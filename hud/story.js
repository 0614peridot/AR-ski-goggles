/**
 * Storyboard runner — chains the scenarios and owns the inputs.
 *   Scenario 1 · Call from HQ (1-1 … 1-8) ─ "Add & Go" ─▶ Scenario 2 · Find the spot (2-1 … 2-7)
 *   ─ front short press ─▶ Scenario 3 · Report incident (3-1 … 3-11)
 *   ─ front short press ─▶ Scenario 4 · Ask for help (4-1 … 4-10) ─ press ─▶ back to scenario 1
 *
 * Inputs (all routed to whichever scenario is active):
 *   press   — Enter / Space, click on a button, XR trigger / A / X / pinch, voice "confirm"
 *   rotate  — ← / →, XR thumbstick
 *   hold L  — key L, XR left grip (push-to-talk walkie, scenario 2)
 *   menu    — M (front short press; also press once scenario 2 is done)
 *   voice   — "confirm" = press; on-screen voice labels ("capture", "done", "send report"…) run that button
 *   restart — R, XR B / Y            jump — 1…8 → 1-x · Shift+1…7 → 2-x · Alt+1…9,0,- → 3-1…3-11
 *                                            Alt+Shift+1…9,0 → 4-1…4-10
 */
import { createCallScenario } from './call-scenario.js';
import { createRouteScenario, ROUTE_STEPS } from './route-scenario.js';
import { CALL_STEPS } from './call-scenario.js';
import { createReportScenario, REPORT_STEPS } from './report-scenario.js';
import { createHelpScenario, HELP_STEPS } from './help-scenario.js';
import { VoiceFeedback } from '../ui/components/voice-feedback.js';

export function createStory(hud, { onStep } = {}) {
  let active = 'call';
  const call = createCallScenario(hud, { onStep, onRoute: () => { active = 'route'; route.start(); } });
  const route = createRouteScenario(hud, { onStep });
  const report = createReportScenario(hud, { onStep, onCall: () => use('help').start() });
  const help = createHelpScenario(hud, { onStep });
  const all = { call, route, report, help };
  const cur = () => all[active];
  const use = (name) => { for (const [k, sc] of Object.entries(all)) if (k !== name) sc.stop(); active = name; return all[name]; };

  function start() { use('call').start(); }
  function restart() { use('call').restart(); }
  function show(s) {
    const name = s === '4-1' || s === '4-2' || s.startsWith('3-') ? 'report' : s.startsWith('4-') ? 'help' : s.startsWith('2-') ? 'route' : 'call';
    use(name).show(s);
  }
  /** Front short press → main menu. After the report it opens as scenario 4 (4-1). */
  function menu() { use('report').start(active === 'report' && report.step === 'done' ? '4' : '3'); }
  /** What a press does once the active scenario has finished: the next storyboard section. */
  function next() {
    if (active === 'route' || active === 'report') menu();
    else restart(); // after scenario 4 (or a skipped task) → back to scenario 1
  }
  function press(said) {
    if (cur().step === 'done') { next(); return; }
    cur().press(said);
  }
  const rotate = (dir) => { if (active === 'call') call.rotate(); else all[active].rotate?.(dir); };
  const holdStart = () => { if (active === 'route') route.holdStart(); };
  const holdEnd = () => { if (active === 'route') route.holdEnd(); };

  /** Voice "confirm" = press the focused / next action, echoed in the Voice Feedback pill. */
  function confirm() {
    const step = cur().step;
    if (step === 'done') { next(); return; }
    if (step === 'idle' || step === 'done') return;
    if (['1-1', '3-3', '3-6', '4-3'].includes(step)) { cur().press('Confirm'); return; } // these frames show their own pill
    const pill = hud.add(hud.stack, VoiceFeedback({ state: 'recognized', text: '“Confirm”' }));
    setTimeout(() => {
      if (cur().step === step) press();
      if (pill.isConnected) hud.remove(pill);
    }, 700);
  }

  /** Any recognised voice phrase. */
  function command(cmd) {
    if (cmd === 'confirm') confirm();
    else all[active].voice?.(cmd);
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey) return;
    if (e.altKey) { // Alt+1…9, 0, - → 3-1 … 3-11 · Alt+Shift → 4-x (e.code: Option on macOS types other characters)
      const k = { Digit0: 10, Minus: 11 }[e.code] ?? +(/^Digit([1-9])$/.exec(e.code)?.[1] || 0);
      const steps = e.shiftKey ? ['4-1', '4-2', ...HELP_STEPS] : REPORT_STEPS;
      if (k && steps[k - 1]) { e.preventDefault(); show(steps[k - 1]); }
      return;
    }
    const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') rotate(e.key === 'ArrowLeft' ? -1 : 1);
    else if (e.key === 'm' || e.key === 'M') menu();
    else if (e.key === 'r' || e.key === 'R') restart();
    else if (e.key === 'l' || e.key === 'L') holdStart();
    else if (e.key === 'c' || e.key === 'C') confirm(); // same as saying "confirm" (no mic needed)
    else if (digit && e.shiftKey) { const s = ROUTE_STEPS[+digit - 1]; if (s) show(s); }
    else if (digit) { const s = CALL_STEPS[+digit - 1]; if (s) show(s); }
  });
  window.addEventListener('keyup', (e) => { if (e.key === 'l' || e.key === 'L') holdEnd(); });

  return { start, restart, show, press, rotate, holdStart, holdEnd, confirm, command, menu, get step() { return cur().step; } };
}
