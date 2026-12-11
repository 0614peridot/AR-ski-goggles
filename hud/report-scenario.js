/**
 * Scenario 3 · Report incident — Figma section 317:4426 (frames 3-1 … 3-11).
 *
 * 3-1 / 3-2 (main menu → "Photo") are the global menu in global-menu.js; this module starts at 3-3.
 * 3-3 Camera ready (viewfinder, listening) ─ "Capture" ─▶ 3-4 recognised ─▶ 3-5 Photo captured ─ "Record" ─▶
 * 3-6 Voice note, live transcript ─ "Done" ─▶ 3-7 Note saved ─ "Set severity" ─▶
 * 3-8 Severity (Low) ─ rotate ─▶ 3-9 "High" ─ press ─▶ 3-10 Review report ─ "Send report" ─▶ 3-11 Sent · toast + chime
 *
 * press (A / Enter / "confirm") = the focused (primary) action. Saying a button's label runs that button.
 */
import { StatusBar } from '../ui/components/status-bar.js';
import { CameraViewfinder } from '../ui/components/camera-viewfinder.js';
import { CapturePanel } from '../ui/components/capture-panel.js';
import { VoiceFeedback } from '../ui/components/voice-feedback.js';
import { VoiceNote } from '../ui/components/voice-note.js';
import { SeveritySelector, SEVERITY_LEVELS } from '../ui/components/severity-selector.js';
import { ReportCard } from '../ui/components/report-card.js';
import { Toast } from '../ui/components/toast.js';
import { AudioCue } from '../ui/components/audio-cue.js';
import { createFlow } from './flow.js';

export const REPORT_STEPS = ['3-1', '3-2', '3-3', '3-4', '3-5', '3-6', '3-7', '3-8', '3-9', '3-10', '3-11'];
const NOTE = 'Adult skier, left knee injury. Conscious and alert. Needs toboggan.';
const NOTE_PARTIAL = 'Adult skier, left knee injury. Conscious and…';
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const LEVEL_WORDS = { low: 'low', med: 'med', medium: 'med', high: 'high', critical: 'critical' };

export function createReportScenario(hud, { onStep, auto = false } = {}) {
  let step = 'idle';
  let clock = null;
  let level = 'low';
  let severity = null; // live SeveritySelector element
  const flow = createFlow({ auto });
  const live = (fn, guard) => flow.live(async (...a) => { stopTimers(); await fn(...a); }, guard);

  const viewBox = layer();
  hud.world.append(viewBox);

  const setStep = (s) => { step = s; onStep?.(s); };
  const stopTimers = () => { clearInterval(clock); clock = null; };

  // ── Panels ────────────────────────────────────────────────────────────────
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
  function rotate(dir = 1) {
    if (step !== '3-8' && step !== '3-9') return;
    const i = SEVERITY_LEVELS.indexOf(level);
    setLevel(SEVERITY_LEVELS[Math.min(SEVERITY_LEVELS.length - 1, Math.max(0, i + (dir < 0 ? -1 : 1)))]);
  }

  function setLevel(lv) {
    level = lv;
    severity?.setLevel(lv);
    setStep(lv === 'low' ? '3-8' : '3-9');
  }

  /** 3-3 Camera ready — entered from the menu ("Photo"). */
  const openCamera = live(async () => {
    hud.set(hud.status, StatusBar(), { animate: false });
    setStep('3-3');
    viewfinder(true);
    await hud.set(hud.stack, [readyPanel(), listening()]);
  });

  const capture = live(async (id, said) => {
    setStep('3-4');
    hud.set(hud.stack, [readyPanel(), heard(said || 'Capture')], { animate: false });
    await flow.sleep(700, id);
    flash();
    await flow.sleep(500, id);
    viewfinder(false);
    setStep('3-5');
    await hud.set(hud.stack, [capturedPanel(), listening()]);
  }, () => step === '3-3');

  const record = live(async (id) => {
    viewfinder(false);
    setStep('3-6');
    let seconds = 0;
    const note = VoiceNote({ state: 'recording', time: mmss(0), transcript: '“”', onPrimary: () => done(), onSecondary: () => cancelNote() });
    await hud.set(hud.stack, note);
    const time = note.querySelector('.ds-voice-note__header .ds-voice-note__meta:last-child');
    const out = note.querySelector('.ds-transcript-line__text');
    clock = setInterval(() => { seconds += 1; if (time) time.textContent = mmss(seconds); }, 1000);
    const words = NOTE.split(' ');
    for (let i = 1; i <= words.length; i++) { out.textContent = `“${words.slice(0, i).join(' ')}`; await flow.sleep(380, id); }
    out.textContent = `“${NOTE}”`; // keeps recording until "Done"
  });

  const done = live(async (id, said) => {
    setStep('3-7');
    const fb = heard(said || 'Done');
    await hud.set(hud.stack, [savedNote(), fb]);
    await flow.sleep(1500, id);
    hud.remove(fb);
  }, () => step === '3-6');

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

  /** 3-11 Sent — toast + chime; the next press finishes the task. */
  const send = live(async (id) => {
    setStep('3-11');
    await hud.set(hud.stack, [Toast({ title: 'Report sent to HQ', caption: 'Photo · Note · Eagle Run · Tower 7' }), AudioCue()]);
    chime();
    await flow.gate(id, 3500);
    await hud.set(hud.stack, []);
    setStep('done');
  }, () => step === '3-10');

  const cancel = live(async () => { viewfinder(false); await hud.set(hud.stack, []); setStep('done'); });

  /** A / Enter / "confirm" = open the current gate, otherwise the focused (primary) action. */
  function press(said) {
    if (flow.advance()) return;
    said = typeof said === 'string' ? said : undefined;
    ({
      '3-3': () => capture(said), '3-5': () => record(), '3-6': () => done(said),
      '3-7': () => toSeverity(), '3-8': () => review(), '3-9': () => review(), '3-10': () => send(),
    })[step]?.();
  }

  /** Spoken labels handled here: the ones that echo their own feedback pill, and severity levels.
   *  Everything else ("Record", "Retake", "Send report"…) is matched to the on-screen button by story.js. */
  function voice(phrase) {
    const label = phrase.replace(/\b\w/g, (c) => c.toUpperCase());
    if (step === '3-3' && phrase === 'capture') { capture(label); return true; }
    if (step === '3-6' && phrase === 'done') { done(label); return true; }
    if ((step === '3-8' || step === '3-9') && LEVEL_WORDS[phrase]) { setLevel(LEVEL_WORDS[phrase]); return true; }
    return false;
  }

  /** Global voice shortcut: enter the camera flow and take the photo in one utterance. */
  async function takePicture(said = 'Take picture') {
    if (step !== '3-3') await openCamera();
    if (step === '3-3') await capture(said);
  }

  // ── Static frames (?step=3-x / Alt+3…0,-) — mirror the Figma frames ───────
  function show(s) {
    if (!REPORT_STEPS.includes(s) || s === '3-1' || s === '3-2') return;
    flow.bump(); stopTimers();
    setStep(s);
    hud.set(hud.status, StatusBar(), { animate: false });
    viewfinder(s === '3-3' || s === '3-4', false);
    if (s === '3-8') level = 'low';
    if (s === '3-9' || s === '3-10') level = 'high';
    const frames = {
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

  function stop() { flow.bump(); stopTimers(); viewBox.replaceChildren(); step = 'idle'; }

  return { start: () => openCamera(), takePicture, show, press, rotate, voice, stop, get step() { return step; } };

  // Shutter: a quick white flash over the viewfinder area.
  function flash() {
    const f = positioned(document.createElement('div'), 0, 0);
    f.dataset.xrTransient = '';
    f.style.cssText += 'width:1920px;height:1080px;background:var(--base-white);';
    hud.world.append(f);
    const remove = () => f.remove();
    f.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' }).finished.finally(remove);
    // Quest can occasionally fail to settle a Web Animation promise after a
    // visibility/session change. Always remove the flash independently too.
    setTimeout(remove, 500);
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
