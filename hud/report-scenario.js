/**
 * Scenario 3 · Report incident — Figma section 317:4426 (frames 3-1 … 3-11).
 *
 * 3-1 Front short press → Menu (Message) ─ rotate ─▶ 3-2 "Photo" focused ─ press ─▶
 * 3-3 Camera ready (viewfinder, listening) ─ "Capture" ─▶ 3-4 recognised ─▶ 3-5 Photo captured ─ "Record" ─▶
 * 3-6 Voice note, live transcript ─ "Done" ─▶ 3-7 Note saved ─ "Set severity" ─▶
 * 3-8 Severity (Low) ─ rotate ─▶ 3-9 "High" ─ press ─▶ 3-10 Review report ─ "Send report" ─▶ 3-11 Sent · toast + chime
 *
 * press (dial / Enter / "confirm") = the focused (primary) action. Saying a button's label runs that button.
 * The main menu is shared with scenario 4: opened as '4' it reports 4-1 / 4-2 ("Call" focused), and selecting
 * Call hands over to help-scenario.js through onCall.
 */
import { StatusBar } from '../ui/components/status-bar.js';
import { Menu, MENU_ITEMS } from '../ui/components/menu.js';
import { CameraViewfinder } from '../ui/components/camera-viewfinder.js';
import { CapturePanel } from '../ui/components/capture-panel.js';
import { VoiceFeedback } from '../ui/components/voice-feedback.js';
import { VoiceNote } from '../ui/components/voice-note.js';
import { SeveritySelector, SEVERITY_LEVELS } from '../ui/components/severity-selector.js';
import { ReportCard } from '../ui/components/report-card.js';
import { Toast } from '../ui/components/toast.js';
import { AudioCue } from '../ui/components/audio-cue.js';

export const REPORT_STEPS = ['3-1', '3-2', '3-3', '3-4', '3-5', '3-6', '3-7', '3-8', '3-9', '3-10', '3-11'];
const NOTE = 'Adult skier, left knee injury. Conscious and alert. Needs toboggan.';
const NOTE_PARTIAL = 'Adult skier, left knee injury. Conscious and…';
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Voice labels on screen → action, per step. 'primary' = the focused button. */
const VOICE = {
  '3-1': { photo: 'openPhoto', call: 'openCall' }, '3-2': { photo: 'openPhoto', call: 'openCall' },
  '4-1': { photo: 'openPhoto', call: 'openCall' }, '4-2': { photo: 'openPhoto', call: 'openCall' },
  '3-3': { capture: 'primary', cancel: 'secondary' },
  '3-5': { record: 'primary', retake: 'secondary' },
  '3-6': { done: 'primary', cancel: 'secondary' },
  '3-7': { 'set severity': 'primary', severity: 'primary', 're-record': 'secondary', rerecord: 'secondary' },
  '3-8': { low: 'level', med: 'level', medium: 'level', high: 'level', critical: 'level' },
  '3-9': { low: 'level', med: 'level', medium: 'level', high: 'level', critical: 'level' },
  '3-10': { 'send report': 'primary', send: 'primary', retake: 'secondary' },
};
/** Every phrase scenario 3 listens for (voice.js matches these). */
export const REPORT_PHRASES = [...new Set(Object.values(VOICE).flatMap(Object.keys))];

export function createReportScenario(hud, { onStep, onCall } = {}) {
  let step = 'idle';
  let run = 0;
  let clock = null;
  let menuFocus = 'message';
  let menuPrefix = '3'; // which storyboard section opened the menu
  const MENU_STEPS = ['3-1', '3-2', '4-1', '4-2'];
  const menuStep = () => (menuFocus === 'photo' ? '3-2' : menuFocus === 'call' ? '4-2' : `${menuPrefix}-1`);
  let level = 'low';
  let severity = null; // live SeveritySelector element

  const viewBox = layer();
  hud.world.append(viewBox);

  const setStep = (s) => { step = s; onStep?.(s); };
  const stopTimers = () => { clearInterval(clock); clock = null; };
  const sleep = (ms, id) => new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej(new Error('cancelled'))), ms));
  const live = (fn) => async (...a) => { const id = ++run; stopTimers(); try { await fn(id, ...a); } catch (e) { if (e.message !== 'cancelled') throw e; } };

  // ── Panels ────────────────────────────────────────────────────────────────
  const menu = () => Menu({ focus: menuFocus, onSelect: (id) => { menuFocus = id; select(); } });
  const readyPanel = () => CapturePanel({ state: 'ready', onPrimary: () => capture(), onSecondary: () => cancel() });
  const capturedPanel = () => CapturePanel({ state: 'captured', onPrimary: () => record(), onSecondary: () => openCamera() });
  const listening = () => VoiceFeedback({ state: 'listening' });
  const heard = (t) => VoiceFeedback({ state: 'recognized', text: `“${t}”` });
  const savedNote = () => VoiceNote({ state: 'saved', onPrimary: () => toSeverity(), onSecondary: () => record() });
  const selector = () => {
    severity = SeveritySelector({ level, onChange: (lv) => setLevel(lv) });
    return severity;
  };
  const report = () => ReportCard({ level, onPrimary: () => send(), onSecondary: () => openCamera() });
  const viewfinder = (on, animate = true) => hud.set(viewBox, on ? positioned(CameraViewfinder(), 480, 300) : [], { animate });

  // ── Live flow ─────────────────────────────────────────────────────────────
  /** Front short press → main menu. */
  const openMenu = live(async (id, prefix = '3') => {
    menuFocus = 'message';
    menuPrefix = prefix;
    viewfinder(false);
    hud.set(hud.status, StatusBar(), { animate: false });
    setStep(menuStep());
    await hud.set(hud.stack, menu());
  });

  function rotate(dir = 1) {
    if (MENU_STEPS.includes(step)) {
      const i = MENU_ITEMS.findIndex((m) => m.id === menuFocus);
      menuFocus = MENU_ITEMS[(i + (dir < 0 ? MENU_ITEMS.length - 1 : 1)) % MENU_ITEMS.length].id;
      setStep(menuStep());
      hud.set(hud.stack, menu(), { animate: false });
    } else if (step === '3-8' || step === '3-9') {
      const i = SEVERITY_LEVELS.indexOf(level);
      setLevel(SEVERITY_LEVELS[Math.min(SEVERITY_LEVELS.length - 1, Math.max(0, i + (dir < 0 ? -1 : 1)))]);
    }
  }

  function setLevel(lv) {
    level = lv;
    severity?.setLevel(lv);
    setStep(lv === 'low' ? '3-8' : '3-9');
  }

  function select() {
    if (menuFocus === 'photo') openCamera();
    else if (menuFocus === 'call') { run++; step = 'idle'; onCall?.(); }
    // Message / Map / Task aren't part of this storyboard.
  }

  const openCamera = live(async () => {
    setStep('3-3');
    viewfinder(true);
    await hud.set(hud.stack, [readyPanel(), listening()]);
  });

  const capture = live(async (id, said) => {
    if (step !== '3-3') return;
    setStep('3-4');
    hud.set(hud.stack, [readyPanel(), heard(said || 'Capture')], { animate: false });
    await sleep(700, id);
    flash();
    await sleep(500, id);
    viewfinder(false);
    setStep('3-5');
    await hud.set(hud.stack, [capturedPanel(), listening()]);
  });

  const record = live(async (id) => {
    setStep('3-6');
    let seconds = 0;
    const note = VoiceNote({ state: 'recording', time: mmss(0), transcript: '“”', onPrimary: () => done(), onSecondary: () => cancelNote() });
    await hud.set(hud.stack, note);
    const time = note.querySelector('.ds-voice-note__header .ds-voice-note__meta:last-child');
    const out = note.querySelector('.ds-transcript-line__text');
    clock = setInterval(() => { seconds += 1; if (time) time.textContent = mmss(seconds); }, 1000);
    const words = NOTE.split(' ');
    for (let i = 1; i <= words.length; i++) { out.textContent = `“${words.slice(0, i).join(' ')}`; await sleep(380, id); }
    out.textContent = `“${NOTE}”`; // keeps recording until "Done"
  });

  const done = live(async (id, said) => {
    if (step !== '3-6') return;
    setStep('3-7');
    const fb = heard(said || 'Done');
    await hud.set(hud.stack, [savedNote(), fb]);
    await sleep(1500, id);
    hud.remove(fb);
  });

  const cancelNote = live(async () => { setStep('3-5'); await hud.set(hud.stack, [capturedPanel(), listening()]); });

  const toSeverity = live(async () => {
    level = 'low';
    setStep('3-8');
    await hud.set(hud.stack, selector());
  });

  const review = live(async () => {
    setStep('3-10');
    await hud.set(hud.stack, report());
  });

  const send = live(async (id) => {
    if (step !== '3-10') return;
    setStep('3-11');
    await hud.set(hud.stack, [Toast({ title: 'Report sent to HQ', caption: 'Photo · Note · Eagle Run · Tower 7' }), AudioCue()]);
    chime();
    await sleep(3500, id);
    await hud.set(hud.stack, []);
    setStep('done');
  });

  const cancel = live(async () => { viewfinder(false); await hud.set(hud.stack, []); setStep('done'); });

  /** R dial press / Enter / "confirm" = the focused action. */
  /** @param {string} [said] voice command behind the press (echoed in the Voice Feedback pill at 3-4 / 3-7) */
  function press(said) {
    said = typeof said === 'string' ? said : undefined;
    ({
      '3-1': select, '3-2': select, '4-1': select, '4-2': select, '3-3': () => capture(said), '3-5': () => record(), '3-6': () => done(said),
      '3-7': () => toSeverity(), '3-8': () => review(), '3-9': () => review(), '3-10': () => send(),
    })[step]?.();
  }

  /** A spoken button label. Returns true when it was handled. */
  function voice(phrase) {
    const action = VOICE[step]?.[phrase];
    if (!action) return false;
    const label = phrase.replace(/\b\w/g, (c) => c.toUpperCase());
    if (action === 'openPhoto') { menuFocus = 'photo'; openCamera(); }
    else if (action === 'openCall') { menuFocus = 'call'; select(); }
    else if (action === 'level') setLevel(phrase === 'medium' ? 'med' : phrase);
    else if (action === 'secondary') ({ '3-3': cancel, '3-5': openCamera, '3-6': cancelNote, '3-7': record, '3-10': openCamera })[step]?.();
    else if (step === '3-3') capture(label);
    else if (step === '3-6') done(label);
    else press();
    return true;
  }

  // ── Static frames (?step=3-x / Alt+1…0,-) — mirror the Figma frames ───────
  function show(s) {
    if (!REPORT_STEPS.includes(s) && !MENU_STEPS.includes(s)) return;
    run++; stopTimers();
    setStep(s);
    hud.set(hud.status, StatusBar(), { animate: false });
    viewfinder(s === '3-3' || s === '3-4', false);
    if (MENU_STEPS.includes(s)) { menuPrefix = s[0]; menuFocus = { '3-1': 'message', '3-2': 'photo', '4-1': 'message', '4-2': 'call' }[s]; }
    if (s === '3-8') level = 'low';
    if (s === '3-9' || s === '3-10') level = 'high';
    const frames = {
      '3-1': () => [menu()], '3-2': () => [menu()], '4-1': () => [menu()], '4-2': () => [menu()],
      '3-3': () => [readyPanel(), listening()],
      '3-4': () => [readyPanel(), heard('Capture')],
      '3-5': () => [capturedPanel(), listening()],
      '3-6': () => [VoiceNote({ state: 'recording', transcript: `“${NOTE_PARTIAL}”` })],
      '3-7': () => [savedNote(), heard('Done')],
      '3-8': () => [selector()], '3-9': () => [selector()],
      '3-10': () => [report()],
      '3-11': () => [Toast({ title: 'Report sent to HQ', caption: 'Photo · Note · Eagle Run · Tower 7' }), AudioCue()],
    };
    hud.set(hud.stack, frames[s](), { animate: false });
  }

  function stop() { run++; stopTimers(); viewBox.replaceChildren(); step = 'idle'; }

  return { start: (prefix) => openMenu(prefix), show, press, rotate, voice, stop, get step() { return step; } };

  // Shutter: a quick white flash over the viewfinder area.
  function flash() {
    const f = positioned(document.createElement('div'), 0, 0);
    f.style.cssText += 'width:1920px;height:1080px;background:var(--base-white);';
    hud.world.append(f);
    f.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' }).finished.finally(() => f.remove());
  }
}

/** Two-note confirmation chime (the "Chime" in the Audio Cue). */
function chime() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    [[880, 0], [1318.5, 0.14]].forEach(([f, t]) => {
      const o = ac.createOscillator(); const g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ac.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 0.6);
      o.connect(g).connect(ac.destination);
      o.start(ac.currentTime + t); o.stop(ac.currentTime + t + 0.65);
    });
    setTimeout(() => ac.close(), 1200);
  } catch {}
}

function positioned(el, x, y) { el.style.position = 'absolute'; el.style.left = `${x}px`; el.style.top = `${y}px`; return el; }
function layer() { const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;'; return d; }
