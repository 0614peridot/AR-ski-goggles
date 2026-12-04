/**
 * Scenario 4 · Ask for help — Figma section 317:4427 (frames 4-1 … 4-10).
 * 4-1 / 4-2 (menu → "Call") are the shared main menu in report-scenario.js; this module starts at 4-3.
 *
 * 4-3 Colleagues, available first ─ "Make a call" ─▶ 4-4 recognised ─▶ 4-5 Calling Chloe ─▶
 * 4-6 1:1 call, live transcript ─▶ 4-7 Chloe replies ─▶ (call ends) 4-8 Help confirmed · Chloe live marker ─▶
 * 4-9 Task complete · recap (5 s countdown) ─▶ 4-10 Back to idle
 */
import { StatusBar } from '../ui/components/status-bar.js';
import { ContactList } from '../ui/components/contact-list.js';
import { VoiceFeedback } from '../ui/components/voice-feedback.js';
import { CallPanel } from '../ui/components/call-panel.js';
import { Transcript } from '../ui/components/transcript.js';
import { Toast } from '../ui/components/toast.js';
import { ArMarker } from '../ui/components/ar-marker.js';
import { TaskRecap } from '../ui/components/task-recap.js';

export const HELP_STEPS = ['4-3', '4-4', '4-5', '4-6', '4-7', '4-8', '4-9', '4-10'];
export const HELP_PHRASES = ['make a call', 'end call'];
const LOCATION = 'Eagle Run · Tower 7';
const CONTACTS = [
  { name: 'Chloe Shin', detail: '0.3 mi', status: 'available' },
  { name: 'Sam Kowitch', detail: '0.9 mi', status: 'available' },
  { name: 'Bennett Sommer', detail: '1.2 mi', status: 'available' },
  { name: 'Ashley Suh', detail: 'On duty · 0.2 mi', status: 'on-duty' },
  { name: 'Muffi Miyajiwala', status: 'offline' },
];
const CALLABLE = CONTACTS.filter((c) => c.status !== 'offline').length;
const lines = (first) => [
  { speaker: 'You', text: `${first}, I need help at Eagle Run, tower 7. Skier with a knee injury.` },
  { speaker: first, text: 'Copy. I’m 0.3 mi away and bringing the toboggan.' },
  { speaker: 'You', text: 'Thanks. See you in two.' },
];
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function createHelpScenario(hud, { onStep } = {}) {
  let step = 'idle';
  let run = 0;
  let clock = null;
  let focus = 0; // focused contact index

  const markerBox = layer();
  hud.world.append(markerBox);

  const setStep = (s) => { step = s; onStep?.(s); };
  const stopTimers = () => { clearInterval(clock); clock = null; };
  const sleep = (ms, id) => new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej(new Error('cancelled'))), ms));
  const live = (fn) => async (...a) => { const id = ++run; try { await fn(id, ...a); } catch (e) { if (e.message !== 'cancelled') throw e; } };

  const callee = () => CONTACTS[focus];
  const first = () => callee().name.split(' ')[0];
  const list = () => ContactList({
    contacts: CONTACTS.map((c, i) => ({ ...c, state: i === focus ? 'focused' : 'default', onAction: () => { focus = i; call(); } })),
  });
  const activePanel = (s) => CallPanel({ state: 'active', title: callee().name, caption: mmss(s), onEnd: () => endCall() });
  const toast = () => Toast({ title: 'Help is on the way', caption: `${first()} is heading to ${LOCATION}` });
  const marker = () => {
    const m = ArMarker({ type: 'colleague', title: `${first()} · 0.3 mi · ~2 min` });
    m.classList.add('hud-world-marker');
    Object.assign(m.style, { left: '1090px', top: '390px' });
    return m;
  };

  // ── Live flow ─────────────────────────────────────────────────────────────
  const start = live(async () => {
    focus = 0;
    markerBox.replaceChildren();
    hud.set(hud.status, StatusBar(), { animate: false });
    setStep('4-3');
    await hud.set(hud.stack, list());
  });

  function rotate(dir = 1) {
    if (step !== '4-3') return;
    focus = (focus + (dir < 0 ? CALLABLE - 1 : 1)) % CALLABLE;
    hud.set(hud.stack, list(), { animate: false });
  }

  const call = live(async (id, said) => {
    if (step !== '4-3') return;
    if (said) {
      setStep('4-4');
      hud.add(hud.stack, VoiceFeedback({ state: 'recognized', text: `“${said}”` }));
      await sleep(900, id);
    }
    setStep('4-5');
    await hud.set(hud.stack, CallPanel({ state: 'connecting', title: callee().name, caption: 'Calling…', onEnd: () => endCall() }));
    await sleep(1800, id);

    setStep('4-6');
    let seconds = 0;
    const panel = activePanel(0);
    const transcript = Transcript({ chip: LOCATION });
    await hud.set(hud.stack, [panel, transcript]);
    clock = setInterval(() => {
      seconds += 1;
      const cap = panel.querySelector('.ds-text-stack__caption');
      if (cap) cap.textContent = mmss(seconds);
    }, 1000);
    for (const [i, line] of lines(first()).entries()) {
      if (i === 1) setStep('4-7');
      const el = transcript.addLine({ speaker: line.speaker, text: '' });
      const out = el.querySelector('.ds-transcript-line__text');
      const words = line.text.split(' ');
      for (let w = 1; w <= words.length; w++) { out.textContent = words.slice(0, w).join(' '); await sleep(110, id); }
      await sleep(i === 2 ? 1800 : 1100, id);
    }
    endCall();
  });

  const endCall = live(async (id) => {
    if (!['4-5', '4-6', '4-7'].includes(step)) return;
    stopTimers();
    setStep('4-8');
    hud.set(markerBox, marker());
    await hud.set(hud.stack, toast());
    await sleep(4000, id);
    recap();
  });

  const recap = live(async (id) => {
    setStep('4-9');
    const card = TaskRecap({ chips: [{ label: 'Photo 1', icon: 'photo' }, { label: 'High', icon: 'warning' }, { label: `${first()} arriving`, icon: 'navigation' }] });
    await hud.set(hud.stack, card);
    const cap = card.querySelector('.ds-task-recap__caption');
    for (let n = 5; n > 0; n--) { if (cap) cap.textContent = `Returning to idle in ${n} sec`; await sleep(1000, id); }
    idle();
  });

  const idle = live(async () => {
    setStep('4-10');
    hud.set(markerBox, []);
    await hud.set(hud.stack, []);
    setStep('done');
  });

  function press(said) {
    said = typeof said === 'string' ? said : undefined;
    if (step === '4-3') call(said);
    else if (['4-5', '4-6', '4-7'].includes(step)) endCall();
    else if (step === '4-8') recap();
    else if (step === '4-9') idle();
  }

  function voice(phrase) {
    if (phrase === 'make a call' && step === '4-3') { call('Make a call'); return true; }
    if (phrase === 'end call' && ['4-5', '4-6', '4-7'].includes(step)) { endCall(); return true; }
    return false;
  }

  // ── Static frames (?step=4-x) — mirror the Figma frames ───────────────────
  function show(s) {
    if (!HELP_STEPS.includes(s)) return;
    run++; stopTimers();
    focus = 0;
    setStep(s);
    hud.set(hud.status, StatusBar(), { animate: false });
    hud.set(markerBox, s === '4-8' ? marker() : [], { animate: false });
    const L = lines(first());
    const t = (n) => Transcript({ lines: L.slice(0, n), chip: LOCATION });
    const frames = {
      '4-3': () => [list()],
      '4-4': () => [list(), VoiceFeedback({ state: 'recognized', text: '“Make a call”' })],
      '4-5': () => [CallPanel({ state: 'connecting', title: callee().name, caption: 'Calling…' })],
      '4-6': () => [activePanel(4), t(1)],
      '4-7': () => [activePanel(14), t(3)],
      '4-8': () => [toast()],
      '4-9': () => [TaskRecap()],
      '4-10': () => [],
    };
    hud.set(hud.stack, frames[s](), { animate: false });
  }

  function stop() { run++; stopTimers(); markerBox.replaceChildren(); step = 'idle'; }

  return { start, show, press, rotate, voice, stop, get step() { return step; } };
}

function layer() { const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;'; return d; }
