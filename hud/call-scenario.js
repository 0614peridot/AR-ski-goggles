/**
 * Scenario 1 · Call from HQ — Figma section 317:4423 (frames 1-1 … 1-8).
 *
 * 1-1 Incoming call (Pick up focused) ─ "Pick up" (Enter / click) ─▶ 1-2 voice feedback "Pick up"
 * 1-3 Connecting ─▶ 1-4 In call, HQ speaking (live transcript) ─▶ 1-5 reply ─▶ call ends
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

const LOCATION = 'Eagle Run · Tower 7';
const LINES = [
  { speaker: 'HQ', text: 'Reported fall on Eagle Run, near tower 7. Can you check the scene?' },
  { speaker: 'You', text: 'Copy. Heading there now.' },
  { speaker: 'HQ', text: 'Thanks. Adding it to your tasks.' },
];
export const CALL_STEPS = ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7', '1-8'];
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function createCallScenario(hud, { onStep, onRoute } = {}) {
  let step = 'idle';
  let run = 0; // bumps on restart/jump so pending timelines stop
  let clock = null;
  let focus = 'primary'; // task suggestion focus

  const setStep = (s) => { step = s; onStep?.(s); };
  const stopTimers = () => { clearInterval(clock); clock = null; };
  const sleep = (ms, id) => new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej(new Error('cancelled'))), ms));
  const live = (fn) => async (...a) => { const id = run; try { await fn(id, ...a); } catch (e) { if (e.message !== 'cancelled') throw e; } };

  // ── Panels ────────────────────────────────────────────────────────────────
  const incomingPanel = () => CallPanel({ state: 'incoming', onPickUp: pickUp, onDismiss: dismiss });
  const activePanel = (seconds) => CallPanel({ state: 'active', caption: mmss(seconds), onEnd: endCall });
  const taskPanel = () => TaskSuggestion({ focus, chip: LOCATION, onDismiss: skip, onAccept: accept });
  const toast = () => Toast({ title: 'Task added', caption: `Starting route to ${LOCATION}` });

  // ── Live flow ─────────────────────────────────────────────────────────────
  const start = live(async (id) => {
    await hud.set(hud.status, StatusBar());
    await sleep(600, id);
    setStep('1-1');
    await hud.set(hud.stack, incomingPanel());
  });

  const pickUp = live(async (id, said = 'Pick up') => {
    if (step !== '1-1') return;
    setStep('1-2');
    hud.add(hud.stack, VoiceFeedback({ state: 'recognized', text: `“${said}”` }));
    await sleep(900, id);
    setStep('1-3');
    await hud.set(hud.stack, CallPanel({ state: 'connecting', onEnd: endCall }));
    await sleep(1500, id);

    setStep('1-4');
    let seconds = 0;
    let panel = activePanel(seconds);
    const transcript = Transcript({ chip: LOCATION });
    await hud.set(hud.stack, [panel, transcript]);
    clock = setInterval(() => {
      seconds += 1;
      const caption = panel.querySelector('.ds-text-stack__caption');
      if (caption) caption.textContent = mmss(seconds);
    }, 1000);

    for (const [i, line] of LINES.entries()) {
      if (i === 1) setStep('1-5');
      await streamLine(transcript, line, id);
      await sleep(i === LINES.length - 1 ? 2200 : 1100, id);
    }
    await endCall();
  });

  async function streamLine(transcript, { speaker, text }, id) {
    const line = transcript.addLine({ speaker, text: '' });
    const out = line.querySelector('.ds-transcript-line__text');
    const words = text.split(' ');
    for (let i = 1; i <= words.length; i++) { out.textContent = words.slice(0, i).join(' '); await sleep(110, id); }
  }

  const endCall = live(async () => {
    if (!['1-3', '1-4', '1-5'].includes(step)) return;
    run++; stopTimers(); // stop the call timeline
    focus = 'primary';
    setStep('1-6');
    await hud.set(hud.stack, taskPanel());
  });

  const dismiss = live(async () => { if (step !== '1-1') return; setStep('idle'); await hud.set(hud.stack, []); });

  function rotate() {
    if (step !== '1-6' && step !== '1-7') return;
    focus = focus === 'primary' ? 'secondary' : 'primary';
    setStep(focus === 'primary' ? '1-6' : '1-7');
    hud.set(hud.stack, taskPanel(), { animate: false });
  }

  const accept = live(async (id) => {
    if (step !== '1-6' && step !== '1-7') return;
    setStep('1-8');
    await hud.set(hud.stack, toast());
    await sleep(3000, id);
    await hud.set(hud.stack, []);
    setStep('done');
    onRoute?.(); // "Add & Go" → scenario 2 starts the route
  });

  const skip = live(async () => { if (step !== '1-6' && step !== '1-7') return; setStep('done'); await hud.set(hud.stack, []); });

  /** @param {string} [said] voice command that triggered the press (shown in the voice feedback pill) */
  function press(said) {
    if (step === '1-1') pickUp(typeof said === 'string' ? said : undefined);
    else if (['1-3', '1-4', '1-5'].includes(step)) endCall();
    else if (step === '1-6') accept();
    else if (step === '1-7') skip();
  }

  // ── Static frames (jump / ?step=) — mirror the Figma frames exactly ─────────
  function show(s) {
    run++; stopTimers();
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

  function restart() { run++; stopTimers(); setStep('idle'); hud.set(hud.stack, [], { animate: false }); start(); }
  /** Leave scenario 1 (another scenario takes over the HUD). */
  function stop() { run++; stopTimers(); step = 'idle'; }

  return { start, restart, show, press, rotate, stop, get step() { return step; } };
}
