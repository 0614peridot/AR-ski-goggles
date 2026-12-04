import { MenuItem } from './menu-item.js';

export const MENU_ITEMS = [
  { id: 'message', title: 'Message', icon: 'message' },
  { id: 'photo',   title: 'Photo',   icon: 'photo' },
  { id: 'call',    title: 'Call',    icon: 'call' },
  { id: 'map',     title: 'Map',     icon: 'map' },
  { id: 'task',    title: 'Task',    icon: 'task' },
];
const POSITIONS = ['far-left', 'near-left', 'focused', 'near-right', 'far-right'];

/**
 * Menu — Figma 195:330
 * Main menu — horizontal dial carousel of five Menu Items (far-left · near-left · focused · near-right · far-right).
 * R Dial rotate = switch focus (wraps around: Message · Photo · Call · Map · Task). R Dial press or say the title = open.
 * @param {object} p
 * @param {'message'|'photo'|'call'|'map'|'task'} [p.focus='message']
 * @param {string} [p.description='Press dial to select']   hint under the focused title
 * @param {(id: string) => void} [p.onSelect]   called with the item id when an item is clicked
 */
export function Menu({ focus = 'message', description = 'Press dial to select', onSelect } = {}) {
  const el = document.createElement('div');
  el.className = 'ds-menu';
  el.dataset.focus = focus;
  const n = MENU_ITEMS.length;
  const f = Math.max(0, MENU_ITEMS.findIndex((i) => i.id === focus));
  POSITIONS.forEach((position, k) => {
    const item = MENU_ITEMS[(f + k - 2 + n) % n];
    const slot = MenuItem({ icon: item.icon, title: item.title, description, position, onClick: onSelect && (() => onSelect(item.id)) });
    slot.dataset.item = item.id; // identity across focus changes (slide animation)
    el.append(slot);
  });
  return el;
}
