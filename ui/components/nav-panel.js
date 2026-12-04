import { Icon } from './icon.js';
import { IconButton } from './icon-button.js';
import { TextStack } from './text-stack.js';

/**
 * Nav Panel — Figma 226:1268
 * Turn-by-turn navigation summary. Expanded = inset pill with a 60px navigation IconButton and a
 * Text Stack (eyebrow / destination / distance·ETA). Compact = container pill with a 24px icon and one Body line
 * (used inside the Status Bar, Island=Navigation).
 * @param {object} p
 * @param {'expanded'|'compact'} [p.state='expanded']
 * @param {string} [p.eyebrow='Navigate to']          expanded only
 * @param {string} [p.title='Eagle Run · Tower 7']    expanded only
 * @param {string} [p.caption='0.6 mi · 2 min ETA']   expanded only
 * @param {string} [p.summary='0.4 mi · 1 min']       compact only
 * @param {string} [p.icon='navigation']
 * @param {Function} [p.onClick]                      expanded: handler for the icon button
 */
export function NavPanel({
  state = 'expanded', eyebrow = 'Navigate to', title = 'Eagle Run · Tower 7', caption = '0.6 mi · 2 min ETA',
  summary = '0.4 mi · 1 min', icon = 'navigation', onClick,
} = {}) {
  const el = document.createElement('div');
  el.className = 'ds-nav-panel';
  el.dataset.state = state;
  if (state === 'compact') {
    el.append(
      Icon({ name: icon, size: 'large' }),
      TextStack({ eyebrow: null, title: null, body: summary, caption: null }),
    );
  } else {
    el.append(
      IconButton({ icon, label: 'Navigation', onClick }),
      TextStack({ eyebrow, title, body: null, caption }),
    );
  }
  return el;
}
