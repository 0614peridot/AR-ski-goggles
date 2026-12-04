/**
 * Scenario 1 · Call from HQ — Figma section 317:4423 (frames 1-1 … 1-8).
 *
 * 1-1 Incoming call (Pick up focused) ─ "Pick up" (Enter / click) ─▶ 1-2 voice feedback "Pick up"
 * 1-3 Connecting ─▶ 1-4 In call, HQ speaking (live transcript) ─▶ 1-5 reply ─▶ call ends
 * Each frame holds until the next press (controller A / trigger, Enter, "confirm"); see flow.js.
 * 1-6 Task suggested ("Add & Go" focused) ─ rotate dial ─▶ 1-7 "Skip" focused ─ press ─▶ 1-8 Task added toast
 *
 * Input is bound in story.js (keyboard, XR controllers, voice).
 */
import { StatusBar } from '../ui/components/status-bar.js';
import { CallPanel } from '../ui/components/call-panel.js';
import { VoiceFeedback } from '../ui/components/voice-feedback.js';
import { Transcript } from '../ui/components/transcript.js';
import { TaskSuggestion } from '../ui/components/task-suggestion.js';
import { Toast } from '../ui/components/toast.js';
import { createFlow } from './flow.js';

const LOCATION = 'Eagle Run · Tower 7';
const LINES = [
  { speaker: 'HQ', text: 'Reported fall on Eagle Run, near tower 7. Can you check the scene?' },
  { speaker: 'You', text: 'Copy. Heading there now.' },
  { speaker: 'HQ', text: 'Thanks. Adding it to your tasks.' },
];
export const CALL_STEPS = ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7', '1-8'];
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function createCallScenario(hud, { onStep, onRoute, auto = false } = {}) {
  let step = 'idle';
  let clock = null;
  let focus = 'primary'; // task suggestion focus
  let seconds = 0;
  let panel = null, transcript = null; // live call panel + transcript (1-4 / 1-5)
  let partial = null; // a transcript line still streaming { out, text }
  const flow = createFlow({ auto });
  const { live } = flow;

  const setStep = (s) => { step = s; onStep?.(s); };
  const stopTimers = () => { clearInterval(clock); clock = null; };

  // ── Panels ────────────────────────────────────────────────────────────────
  const incomingPanel = () => CallPanel({ state: 'incoming', onPickUp: () => pickUp(), onDismiss: () => dismiss() });
  const activePanel = (s) => CallPanel({ state: 'active', caption: mmss(s), onEnd: () => endCall() });
  const taskPanel = () => TaskSuggestion({ focus, chip: LOCATION, onDismiss: () => skip(), onAccept: () => accept() });
  const toast = () => Toast({ title: 'Task added', caption: `Starting route to ${LOCATION}` });

  // ── Live flow — every frame holds until the next press (A / Enter / "confirm") ──
  const start = live(async (id) => {
    await hud.set(hud.status, StatusBar());
    await flow.sleep(600, id);
    setStep('1-1');
    await hud.set(hud.stack, incomingPanel());
  });

  /** 1-1 "Pick up" → 1-2 (voice feedback, acknowledges the press) → 1-3 Connecting. */
  const pickUp = live(async (id, said = 'Pick up') => {
    setStep('1-2');
    hud.add(hud.stack, VoiceFeedback({ state: 'recognized', text: `“${said}”` }));
    await flow.sleep(900, id);
    setStep('1-3');
    await hud.set(hud.stack, CallPanel({ state: 'connecting', onEnd: () => endCall() }));
    await flow.gate(id, 1500);
    inCall();
  }, () => step === '1-1');

  /** 1-4 In call — HQ speaks. */
  const inCall = live(async (id) => {
    setStep('1-4');
    seconds = 0;
    panel = activePanel(seconds);
    transcript = Transcript({ chip: LOCATION });
    await hud.set(hud.stack, [panel, transcript]);
    stopTimers();
    clock = setInterval(() => {
      seconds += 1;
      const caption = panel?.querySelector('.ds-text-stack__caption');
      if (caption) caption.textContent = mmss(seconds);
    }, 1000);
    await streamLine(LINES[0], id);
    await flow.gate(id, 1100);
    reply();
  });

  /** 1-5 You reply, HQ answers. */
  const reply = live(async (id) => {
    finishPartial();
    setStep('1-5');
    await streamLine(LINES[1], id);
    await flow.sleep(700, id);
    await streamLine(LINES[2], id);
    await flow.gate(id, 2200);
    endCall();
  }, () => step === '1-4');

  async function streamLine({ speaker, text }, id) {
    const line = transcript.addLine({ speaker, text: '' });
    const out = line.querySelector('.ds-transcript-line__text');
    partial = { out, text };
    const words = text.split(' ');
    for (let i = 1; i <= words.length; i++) { out.textContent = words.slice(0, i).join(' '); await flow.sleep(110, id); }
    partial = null;
  }
  /** Skipping ahead mid-sentence: show the whole sentence instead of a cut-off one. */
  function finishPartial() { if (partial) partial.out.textContent = partial.text; partial = null; }

  /** 1-6 Call ended → task suggested ("Add & Go" focused). */
  const endCall = live(async () => {
    stopTimers(); partial = null; panel = transcript = null;
    focus = 'primary';
    setStep('1-6');
    await hud.set(hud.stack, taskPanel());
  }, () => ['1-3', '1-4', '1-5'].includes(step));

  const dismiss = live(async () => { setStep('done'); await hud.set(hud.stack, []); }, () => step === '1-1');

  function rotate() {
    if (step !== '1-6' && step !== '1-7') return;
    focus = focus === 'primary' ? 'secondary' : 'primary';
    setStep(focus === 'primary' ? '1-6' : '1-7');
    hud.set(hud.stack, taskPanel(), { animate: false });
  }

  /** 1-8 "Add & Go" → toast, then (next press) scenario 2 starts the route. */
  const accept = live(async (id) => {
    setStep('1-8');
    await hud.set(hud.stack, toast());
    await flow.gate(id, 3000);
    await hud.set(hud.stack, []);
    setStep('done');
    onRoute?.();
  }, () => step === '1-6' || step === '1-7');

  const skip = live(async () => { setStep('done'); await hud.set(hud.stack, []); }, () => step === '1-6' || step === '1-7');

  /** A / Enter / "confirm": open the current gate, otherwise the focused button. */
  function press(said) {
    if (flow.advance()) return;
    said = typeof said === 'string' ? said : undefined;
    if (step === '1-1') pickUp(said);
    else if (step === '1-3') inCall();
    else if (step === '1-4') reply();
    else if (step === '1-5') endCall();
    else if (step === '1-6') accept();
    else if (step === '1-7') skip();
  }

  /** Spoken button labels handled here (the rest are matched against the on-screen buttons). */
  function voice(phrase) {
    if (phrase === 'pick up' && step === '1-1') { pickUp('Pick up'); return true; }
    return false;
  }

  // ── Static frames (jump / ?step=) — mirror the Figma frames exactly ─────────
  function show(s) {
    flow.bump(); stopTimers();
    const frames = {
      '1-1': () => [incomingPanel()],
      '1-2': () => [incomingPanel(), VoiceFeedback({ state: 'recognized', text: '“Pick up”' })],
      '1-3': () => [CallPanel({ state: 'connecting', onEnd: endCall })],
      '1-4': () => [activePanel(4), Transcript({ lines: LINES.slice(0, 1), chip: LOCATION })],
      '1-5': () => [activePanel(12), Transcript({ lines: LINES, chip: LOCATION })],
      '1-6': () => { focus = 'primary'; return [taskPanel()]; },
      '1-7': () => { focus = 'secondary'; return [taskPanel()]; },
      '1-8': () => [toast()],
    };
    if (!frames[s]) return;
    setStep(s);
    hud.set(hud.status, StatusBar(), { animate: false });
    hud.set(hud.stack, frames[s](), { animate: false });
  }

  function restart() { flow.bump(); stopTimers(); setStep('idle'); hud.set(hud.stack, [], { animate: false }); start(); }
  /** Leave scenario 1 (another scenario takes over the HUD). */
  function stop() { flow.bump(); stopTimers(); step = 'idle'; }

  return { start, restart, show, press, rotate, voice, stop, get step() { return step; } };
}
