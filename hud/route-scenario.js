/**
 * Scenario 2 · Find the spot — Figma section 317:4425 (frames 2-1 … 2-7).
 *
 * 2-1 Route started (Nav Panel expanded, destination marker, AR path) ─ moving ─▶
 * 2-2 Moving — Nav collapses into the status-bar island ─▶ 2-3 "Turn right" toast (transient) ─▶
 * 2-4 Approaching — incident marker ─▶ 2-5 Arrived toast ─ hold L ─▶ 2-6 broadcast (Walkie talking)
 * ─ release ─▶ 2-7 HQ reply (Walkie receiving, auto-hides) ─▶ done
 *
 * Navigation runs on timers (it simulates skiing down); press / "confirm" skips ahead to the next frame.
 * At 2-5, holding L (key L, left grip) talks; press / "confirm" does a short hands-free broadcast instead.
 */
import { StatusBar } from '../ui/components/status-bar.js';
import { NavPanel } from '../ui/components/nav-panel.js';
import { ArMarker } from '../ui/components/ar-marker.js';
import { Toast } from '../ui/components/toast.js';
import { WalkiePanel } from '../ui/components/walkie-panel.js';
import { ArPath } from './ar-path.js';

const LOCATION = 'Eagle Run · Tower 7';
const BROADCAST = 'On scene at Eagle Run T7.';
const REPLY = 'Copy. Chloe is 0.3 mi from you.';
export const ROUTE_STEPS = ['2-1', '2-2', '2-3', '2-4', '2-5', '2-6', '2-7'];

/** Frame data straight from the storyboard. marker x/y = instance top-left, s = instance scale. */
const FRAMES = {
  '2-1': { island: 'none', marker: { type: 'destination', caption: '0.6 mi', x: 1106, y: 388, s: 1 } },
  '2-2': { island: 'navigation', nav: '0.4 mi · 1 min', marker: { type: 'destination', caption: '0.4 mi', x: 1124, y: 394, s: 1.1 } },
  '2-3': { island: 'navigation', nav: '0.2 mi · 40 sec', marker: null },
  '2-4': { island: 'navigation', nav: '120 ft', marker: { type: 'incident', caption: '120 ft', x: 1115, y: 279, s: 1.2 } },
  '2-5': { island: 'none', marker: { type: 'incident', caption: 'On scene', x: 1090, y: 310, s: 1.4 } },
  '2-6': { island: 'none', marker: { type: 'incident', caption: 'On scene', x: 1090, y: 310, s: 1.4 } },
  '2-7': { island: 'none', marker: { type: 'incident', caption: 'On scene', x: 1090, y: 310, s: 1.4 } },
};
/** How long each moving frame lasts before the next one (ms). */
const DWELL = { '2-1': 4500, '2-2': 4000, '2-3': 2800, '2-4': 3500 };

export function createRouteScenario(hud, { onStep } = {}) {
  let step = 'idle';
  let run = 0;
  let marker = null; // current marker element (reused while the type stays the same)
  let island = null;

  const pathBox = layer();
  const markerBox = layer();
  hud.world.append(pathBox, markerBox);

  const setStep = (s) => { step = s; onStep?.(s); };
  const sleep = (ms, id) => new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej(new Error('cancelled'))), ms));
  const live = (fn) => async (...a) => { const id = run; try { await fn(id, ...a); } catch (e) { if (e.message !== 'cancelled') throw e; } };

  // ── Rendering helpers ─────────────────────────────────────────────────────
  function setStatus(f, animate) {
    const changed = island !== f.island;
    island = f.island;
    hud.set(hud.status, StatusBar({ island: f.island, navSummary: f.nav }), { animate: animate && changed });
  }

  function setPath(s, animate) {
    hud.set(pathBox, ArPath(s), { animate });
  }

  function setMarker(m, animate) {
    if (!m) { marker = null; hud.set(markerBox, [], { animate }); return; }
    if (!marker || marker.dataset.type !== m.type) {
      marker = ArMarker({ type: m.type, caption: m.caption });
      marker.classList.add('hud-world-marker');
      place(marker, m);
      hud.set(markerBox, marker, { animate });
      return;
    }
    // Same marker, closer: glide and grow (CSS transition), update the distance.
    if (!animate) marker.style.transition = 'none';
    place(marker, m);
    const cap = marker.querySelector('.ds-text-stack__caption');
    if (cap) cap.textContent = m.caption;
    if (!animate) { void marker.offsetWidth; marker.style.transition = ''; }
  }

  function render(s, { animate = true } = {}) {
    const f = FRAMES[s];
    setStatus(f, animate);
    if (s <= '2-4') setPath(s, animate); else setPath(null, animate);
    setMarker(f.marker, animate);
  }

  const navPanel = () => NavPanel({ state: 'expanded', eyebrow: 'Navigate to', title: LOCATION, caption: '0.6 mi · 2 min ETA' });
  const turnToast = () => Toast({ title: 'Turn right', caption: 'in 200 ft', icon: 'arrow-right' });
  const arrivedToast = () => Toast({ title: 'You’ve arrived', caption: LOCATION, icon: 'location' });

  // ── Live flow ─────────────────────────────────────────────────────────────
  const goto = live(async (id, s) => {
    setStep(s);
    render(s);
    if (s === '2-1') hud.set(hud.stack, navPanel());
    else if (s === '2-2' || s === '2-4') hud.set(hud.stack, []);
    else if (s === '2-3') hud.set(hud.stack, turnToast());
    else if (s === '2-5') {
      await hud.set(hud.stack, arrivedToast());
      await sleep(3000, id);
      if (step === '2-5') hud.set(hud.stack, []);
      return; // waits for L hold / press
    }
    if (DWELL[s]) { await sleep(DWELL[s], id); goto(ROUTE_STEPS[ROUTE_STEPS.indexOf(s) + 1]); }
  });

  const start = () => { run++; reset(); goto('2-1'); };

  /** Hold L — push-to-talk to All Patrol + HQ. The transcript streams while held. */
  const holdStart = live(async (id) => {
    if (step !== '2-5') return;
    run++; id = run; // stop the arrived-toast timer
    setStep('2-6');
    const panel = WalkiePanel({ state: 'talking', text: '“”' });
    await hud.set(hud.stack, panel);
    const out = panel.querySelector('.ds-walkie-panel__body');
    const words = BROADCAST.split(' ');
    for (let i = 1; i <= words.length; i++) { out.textContent = `“${words.slice(0, i).join(' ')}${i < words.length ? '' : '”'}`; await sleep(180, id); }
  });

  /** Release L — the panel disappears (live audio, no "sent" state), then HQ answers. */
  const holdEnd = live(async (id) => {
    if (step !== '2-6') return;
    run++; id = run;
    await hud.set(hud.stack, []);
    await sleep(900, id);
    setStep('2-7');
    await hud.set(hud.stack, WalkiePanel({ state: 'receiving', speaker: 'HQ', text: `“${REPLY}”` }));
    await sleep(4500, id); // auto-hide
    await hud.set(hud.stack, []);
    setStep('done');
  });

  /** Hands-free broadcast (press / "confirm" at 2-5): talk for a moment, then release. */
  const broadcast = live(async () => {
    await holdStart();
    await new Promise((r) => setTimeout(r, 600));
    holdEnd();
  });

  function press() {
    const i = ROUTE_STEPS.indexOf(step);
    if (i >= 0 && i < 4) { run++; goto(ROUTE_STEPS[i + 1]); } // skip ahead while navigating
    else if (step === '2-5') broadcast();
    else if (step === '2-6') holdEnd();
    else if (step === '2-7') { run++; hud.set(hud.stack, []); setStep('done'); }
  }

  // ── Static frames (?step=2-x / Shift+1–7) — mirror the Figma frames ───────
  function show(s) {
    if (!FRAMES[s]) return;
    run++;
    island = null;
    setStep(s);
    render(s, { animate: false });
    const stack = {
      '2-1': () => [navPanel()],
      '2-3': () => [turnToast()],
      '2-5': () => [arrivedToast()],
      '2-6': () => [WalkiePanel({ state: 'talking', text: `“${BROADCAST}”` })],
      '2-7': () => [WalkiePanel({ state: 'receiving', speaker: 'HQ', text: `“${REPLY}”` })],
    }[s];
    hud.set(hud.stack, stack ? stack() : [], { animate: false });
  }

  function reset() { marker = null; island = null; pathBox.replaceChildren(); markerBox.replaceChildren(); }
  /** Leave scenario 2 (another scenario takes over the HUD). */
  function stop() { run++; reset(); step = 'idle'; }

  return { start, show, press, holdStart, holdEnd, stop, get step() { return step; } };
}

function place(el, { x, y, s }) {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.scale = String(s);
}
function layer() { const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;'; return d; }
