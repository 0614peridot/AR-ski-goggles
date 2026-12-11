/**
 * Storyboard runner — chains the scenarios, owns the global menu and the inputs.
 *   Scenario 1 · Call from HQ (1-1 … 1-8) ─ "Add & Go" ─▶ Scenario 2 · Find the spot (2-1 … 2-7)
 *   ─ press ─▶ menu (3-1) ─ Photo ─▶ Scenario 3 · Report incident (3-3 … 3-11)
 *   ─ press ─▶ menu (4-1) ─ Call ─▶ Scenario 4 · Ask for help (4-3 … 4-10) ─ press ─▶ back to scenario 1
 *
 * Nothing advances on its own: every frame waits for the next press (flow.js). ?autoplay uses timers instead.
 *
 * Inputs (all routed to the open menu, otherwise to whichever scenario is active):
 *   press   — right-controller trigger / A, Enter / Space, click, voice "confirm" / "select"
 *   rotate  — right-controller thumbstick ← →, arrow keys (menu carousel, Add & Go ↔ Skip, severity, contacts)
 *   menu    — controller X, E, W or M (open / close the global menu), Esc closes · voice "menu" / "close menu"
 *   voice   — any button label on screen ("pick up", "dismiss", "add and go", "send report"…) presses it
 *   walkie  — hold Q (L also supported), hold left-controller trigger (push-to-talk walkie, scenario 2)
 *   restart — R, controller B / Y      jump — 1…8 → 1-x · Shift+1…7 → 2-x · Alt+1…9,0,- → 3-1…3-11
 *                                              Alt+Shift+1…9,0 → 4-1…4-10
 */
import { createCallScenario } from './call-scenario.js';
import { createRouteScenario, ROUTE_STEPS } from './route-scenario.js';
import { CALL_STEPS } from './call-scenario.js';
import { createReportScenario, REPORT_STEPS } from './report-scenario.js';
import { createHelpScenario, HELP_STEPS } from './help-scenario.js';
import { createGlobalMenu } from './global-menu.js';
import { VoiceFeedback } from '../ui/components/voice-feedback.js';

/**
 * Everything the recogniser listens for besides "confirm": every button label used in the storyboard, the
 * menu titles, severity levels and a few navigation words. Saying a label presses the button with that label
 * on screen (or the scenario handles it, e.g. "Capture" / "Done" echo their own feedback pill).
 */
export const VOICE_PHRASES = [
  'next', 'before', 'previous', 'menu', 'close menu',
  'pick up', 'dismiss', 'end call', 'add and go', 'skip',                    // 1 · call from HQ
  'take picture', 'take photo', 'capture', 'cancel', 'retake', 'record', 'done', 're-record', 'set severity', 'send report', // 3 · report
  'low', 'medium', 'high', 'critical',
  'make a call', 'send message', 'view more',                               // 4 · ask for help
  'call chloe', 'call sam', 'call bennett', 'call ashley',
  'message chloe', 'message sam', 'message bennett', 'message ashley',
  'message', 'photo', 'call', 'map', 'task',                                // global menu
];
/** Frames that show their own "recognised" pill, so the generic one would be a duplicate. */
const OWN_PILL = ['1-1', '3-3', '3-6', '4-3'];
const MENU_FRAMES = ['3-1', '3-2', '4-1', '4-2'];

export function createStory(hud, { onStep, auto = false } = {}) {
  let active = 'call';
  const heldWalkieKeys = new Set();
  const opts = { onStep, auto };
  const call = createCallScenario(hud, { ...opts, onRoute: () => use('route').start() });
  const route = createRouteScenario(hud, opts);
  const report = createReportScenario(hud, opts);
  const help = createHelpScenario(hud, opts);
  const all = { call, route, report, help };
  const cur = () => all[active];
  const use = (name) => { for (const [k, sc] of Object.entries(all)) if (k !== name) sc.stop(); active = name; return all[name]; };

  // Menu items that have a scenario behind them.
  const TARGET = { photo: 'report', call: 'help', map: 'route' };
  function openTarget(id) {
    if (id === 'message') {
      menu.close();
      use('help').startMessage();
      return true;
    }
    if (!TARGET[id]) return false;
    menu.close();
    use(TARGET[id]).start();
    return true;
  }
  const menu = createGlobalMenu(hud, {
    onStep,
    onSelect: openTarget,
  });

  function start() { menu.close(); use('call').start(); }
  function restart() { menu.close(); use('call').restart(); }
  function show(s) {
    menu.close();
    if (MENU_FRAMES.includes(s)) { use(active); for (const sc of Object.values(all)) sc.stop(); hud.set(hud.stack, [], { animate: false }); menu.frame(s); return; }
    const name = s.startsWith('3-') ? 'report' : s.startsWith('4-') ? 'help' : s.startsWith('2-') ? 'route' : 'call';
    use(name).show(s);
  }

  /** Controller X / M: open or close the global menu. After the report it opens as scenario 4 (4-1). */
  function openMenu() { menu.show(active === 'report' && report.step === 'done' ? '4' : '3'); }
  function toggleMenu() { if (menu.isOpen) { menu.close(); onStep?.(cur().step); } else openMenu(); }

  /** What a press does once the active scenario has finished: the next storyboard section. */
  function next() {
    if (active === 'route' || active === 'report') openMenu();
    else restart(); // after scenario 4 (or a skipped task) → back to scenario 1
  }
  /** A / trigger / Enter — the next interaction. */
  function press(said) {
    if (menu.isOpen) { menu.press(); return; }
    if (cur().step === 'done') { next(); return; }
    cur().press(said);
  }
  const rotate = (dir) => {
    if (menu.isOpen) menu.rotate(dir);
    else if (active === 'call') call.rotate();
    else all[active].rotate?.(dir);
  };
  const holdStart = () => { if (!menu.isOpen && active === 'route') route.holdStart(); };
  const holdEnd = () => { if (!menu.isOpen && active === 'route') route.holdEnd(); };

  /** Echo a spoken command in the Voice Feedback pill, then act (unless the frame moved on meanwhile). */
  function echo(text, act) {
    const step = cur().step;
    if (OWN_PILL.includes(step)) { act(); return; }
    const pill = hud.add(hud.stack, VoiceFeedback({ state: 'recognized', text: `“${text}”` }));
    setTimeout(() => {
      if (cur().step === step) act();
      if (pill.isConnected) hud.remove(pill);
    }, 650);
  }

  /** Voice "confirm" / "select" = press, echoed in the Voice Feedback pill. */
  function confirm(word = 'Confirm') {
    if (menu.isOpen) { menu.press(); return; }
    const step = cur().step;
    if (step === 'done') { next(); return; }
    if (step === 'idle') return;
    if (OWN_PILL.includes(step)) { cur().press(word); return; }
    echo(word, () => press());
  }

  /** The on-screen button whose label is `phrase` ("“Add & Go”" ↔ "add and go"). */
  function buttonFor(phrase) {
    const norm = (t) => t.toLowerCase().replace(/[“”"'.…]/g, '').replace(/&/g, 'and').replace(/[-\s]+/g, ' ').trim();
    const want = norm(phrase);
    for (const b of hud.stack.querySelectorAll('button:not(:disabled)')) {
      const label = b.querySelector('.ds-button__label')?.textContent || b.getAttribute('aria-label') || '';
      if (norm(label) === want) return { button: b, label: label.replace(/[“”"]/g, '') };
    }
    return null;
  }

  /** Any recognised voice phrase. */
  function command(cmd) {
    if (cmd === 'next') { rotate(1); return; }
    if (cmd === 'before' || cmd === 'previous') { rotate(-1); return; }
    if (cmd === 'menu') { toggleMenu(); return; }
    if (cmd === 'close menu') { if (menu.isOpen) toggleMenu(); return; }
    if (cmd === 'take picture' || cmd === 'take photo') {
      menu.close();
      use('report').takePicture(cmd.replace(/\b\w/g, (c) => c.toUpperCase()));
      return;
    }
    const contact = /^(call|message) (chloe|sam|bennett|ashley)$/.exec(cmd);
    if (contact) {
      menu.close();
      const helper = use('help');
      if (contact[1] === 'call') helper.callContact(contact[2], `Call ${contact[2].replace(/^./, (c) => c.toUpperCase())}`);
      else helper.sendMessage(contact[2]);
      return;
    }
    if (cmd === 'message' || cmd === 'send message') {
      menu.close();
      use('help').startMessage();
      return;
    }
    if (menu.isOpen) {
      if (cmd === 'confirm') menu.press();
      else menu.voice(cmd);
      return;
    }
    if (cmd === 'confirm') { confirm(); return; }
    if (all[active].voice?.(cmd)) return;
    const hit = buttonFor(cmd);
    if (hit) { echo(hit.label, () => hit.button.isConnected && hit.button.click()); return; }
    // A menu title said outside the menu opens that item directly.
    if (TARGET[cmd]) { menu.show('3', cmd); menu.press(); }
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
    const key = e.key.toLowerCase();
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') rotate(e.key === 'ArrowLeft' ? -1 : 1);
    else if (key === 'e' || key === 'w' || key === 'm') toggleMenu();
    else if (e.key === 'Escape' && menu.isOpen) toggleMenu();
    else if (key === 'r') restart();
    else if (key === 'q' || key === 'l') {
      heldWalkieKeys.add(key);
      if (heldWalkieKeys.size === 1) holdStart();
    }
    else if (key === 'c') confirm(); // same as saying "confirm" (no mic needed)
    else if (digit && e.shiftKey) { const s = ROUTE_STEPS[+digit - 1]; if (s) show(s); }
    else if (digit) { const s = CALL_STEPS[+digit - 1]; if (s) show(s); }
  });
  const releaseWalkie = (key) => {
    if (!heldWalkieKeys.delete(key) || heldWalkieKeys.size) return;
    holdEnd();
  };
  window.addEventListener('keyup', (e) => releaseWalkie(e.key.toLowerCase()));
  window.addEventListener('blur', () => {
    if (!heldWalkieKeys.size) return;
    heldWalkieKeys.clear();
    holdEnd();
  });

  return {
    start, restart, show, press, rotate, holdStart, holdEnd, confirm, command, toggleMenu,
    get step() { return menu.isOpen ? menu.step : cur().step; },
  };
}
