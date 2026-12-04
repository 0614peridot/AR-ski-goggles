/**
 * Storyboard runner — chains the scenarios and owns the inputs.
 *   Scenario 1 · Call from HQ (1-1 … 1-8) ─ "Add & Go" ─▶ Scenario 2 · Find the spot (2-1 … 2-7)
 *
 * Inputs (all routed to whichever scenario is active):
 *   press   — Enter / Space, click on a button, XR trigger / A / X / pinch, voice "confirm"
 *   rotate  — ← / →, XR thumbstick
 *   hold L  — key L, XR left grip (push-to-talk walkie, scenario 2)
 *   restart — R, XR B / Y            jump — 1…8 → 1-x · Shift+1…7 → 2-x
 */
import { createCallScenario } from './call-scenario.js';
import { createRouteScenario, ROUTE_STEPS } from './route-scenario.js';
import { CALL_STEPS } from './call-scenario.js';
import { VoiceFeedback } from '../ui/components/voice-feedback.js';

export function createStory(hud, { onStep } = {}) {
  let active = 'call';
  const call = createCallScenario(hud, { onStep, onRoute: () => { active = 'route'; route.start(); } });
  const route = createRouteScenario(hud, { onStep });
  const cur = () => (active === 'call' ? call : route);

  function start() { route.stop(); active = 'call'; call.start(); }
  function restart() { route.stop(); active = 'call'; call.restart(); }
  function show(s) {
    if (s.startsWith('2-')) { call.stop(); active = 'route'; route.show(s); }
    else { route.stop(); active = 'call'; call.show(s); }
  }
  const press = (said) => cur().press(said);
  const rotate = () => { if (active === 'call') call.rotate(); };
  const holdStart = () => { if (active === 'route') route.holdStart(); };
  const holdEnd = () => { if (active === 'route') route.holdEnd(); };

  /** Voice "confirm" = press the focused / next action, echoed in the Voice Feedback pill. */
  function confirm() {
    const step = cur().step;
    if (step === 'idle' || step === 'done') return;
    if (step === '1-1') { call.press('Confirm'); return; } // the call flow shows its own pill (1-2)
    const pill = hud.add(hud.stack, VoiceFeedback({ state: 'recognized', text: '“Confirm”' }));
    setTimeout(() => {
      if (cur().step === step) press();
      if (pill.isConnected) hud.remove(pill);
    }, 700);
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') rotate();
    else if (e.key === 'r' || e.key === 'R') restart();
    else if (e.key === 'l' || e.key === 'L') holdStart();
    else if (e.key === 'c' || e.key === 'C') confirm(); // same as saying "confirm" (no mic needed)
    else if (digit && e.shiftKey) { const s = ROUTE_STEPS[+digit - 1]; if (s) show(s); }
    else if (digit) { const s = CALL_STEPS[+digit - 1]; if (s) show(s); }
  });
  window.addEventListener('keyup', (e) => { if (e.key === 'l' || e.key === 'L') holdEnd(); });

  return { start, restart, show, press, rotate, holdStart, holdEnd, confirm, get step() { return cur().step; } };
}
