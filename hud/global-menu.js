/**
 * Global menu — Figma 195:330 (Menu, Focus = Message · Photo · Call · Map · Task).
 *
 * Opens over whatever is on the HUD (controller X / key M) and closes again with the same button; the
 * scenario underneath is only hidden, so closing returns to it. While open it owns the inputs:
 *   thumbstick ← → / arrow keys  slide the carousel (wraps around), like the R dial in the design
 *   A / trigger / Enter / "confirm" / saying a title  open the focused item
 * The slide between Focus variants stands in for Figma's Smart Animate: every item glides from its old slot
 * to its new one (FLIP), and the item that wraps around fades in from the edge.
 *
 * Storyboard step names are kept for the frames that exist: Message focused = 3-1 (or 4-1 when opened after the
 * report), Photo = 3-2, Call = 4-2; Map / Task report 'menu'.
 */
import { Menu, MENU_ITEMS } from '../ui/components/menu.js';

const HINT = 'Press dial to select';
const SLIDE_MS = 260;

export function createGlobalMenu(hud, { onStep, onSelect } = {}) {
  let open = false;
  let focus = 'message';
  let prefix = '3';
  let hint = HINT;
  let hintTimer = null;

  const stepName = () => (focus === 'photo' ? '3-2' : focus === 'call' ? '4-2' : focus === 'message' ? `${prefix}-1` : 'menu');
  const report = () => onStep?.(stepName());

  function render({ dir = 0, animate = false } = {}) {
    const before = dir ? measure() : null;
    const el = Menu({ focus, description: hint, onSelect: (id) => { focus = id; select(); } });
    hud.set(hud.menu, el, { animate });
    if (before) slide(el, before, dir);
  }

  /** Item centres (in stage px) before the change. */
  function measure() {
    const scale = stageScale();
    const m = new Map();
    for (const item of hud.menu.querySelectorAll('[data-item]')) {
      const r = item.getBoundingClientRect();
      m.set(item.dataset.item, (r.left + r.width / 2) / scale);
    }
    return m;
  }

  function slide(el, before, dir) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const scale = stageScale();
    for (const item of el.querySelectorAll('[data-item]')) {
      const r = item.getBoundingClientRect();
      const was = before.get(item.dataset.item);
      const dx = was == null ? null : was - (r.left + r.width / 2) / scale;
      const keyframes = dx == null || Math.abs(dx) > 260
        ? [{ opacity: 0, transform: `translateX(${dir * 48}px)` }, { opacity: 1, transform: 'none' }] // wrapped around
        : [{ transform: `translateX(${dx}px)` }, { transform: 'none' }];
      item.animate(keyframes, { duration: SLIDE_MS, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  }

  const stageScale = () => hud.stage.getBoundingClientRect().width / 1920 || 1;

  // ── API ───────────────────────────────────────────────────────────────────
  function show(p = '3', f = 'message', { animate = true } = {}) {
    prefix = p;
    focus = f;
    hint = HINT;
    open = true;
    hud.stage.dataset.menuOpen = '';
    render({ animate });
    report();
  }

  function close() {
    if (!open) return;
    open = false;
    clearTimeout(hintTimer);
    delete hud.stage.dataset.menuOpen;
    hud.set(hud.menu, []);
  }

  function rotate(dir = 1) {
    if (!open) return;
    const i = MENU_ITEMS.findIndex((m) => m.id === focus);
    const n = MENU_ITEMS.length;
    focus = MENU_ITEMS[(i + (dir < 0 ? n - 1 : 1)) % n].id;
    hint = HINT;
    render({ dir: dir < 0 ? -1 : 1 });
    report();
  }

  /** Open the focused item. Items without a scenario say so in the hint instead. */
  function select() {
    if (!open) return;
    const id = focus;
    if (onSelect?.(id)) return;
    hint = 'Not in this demo yet';
    render();
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { if (open && hint !== HINT) { hint = HINT; render(); } }, 1600);
  }

  /** Saying an item's title focuses and opens it. */
  function voice(phrase) {
    if (!open) return false;
    const item = MENU_ITEMS.find((m) => m.title.toLowerCase() === phrase);
    if (!item) return false;
    focus = item.id;
    render();
    report();
    select();
    return true;
  }

  return {
    show, close, rotate, voice,
    press: select,
    get isOpen() { return open; },
    get step() { return stepName(); },
    /** Static storyboard frames 3-1 / 3-2 / 4-1 / 4-2. */
    frame(s) { show(s[0], { '3-1': 'message', '3-2': 'photo', '4-1': 'message', '4-2': 'call' }[s], { animate: false }); },
  };
}
