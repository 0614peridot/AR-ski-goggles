import { Icon } from './icon.js';

/**
 * Toast — Figma 218:804
 * Short confirmation pill: green check + title (Body Strong) + caption.
 * @param {object} p
 * @param {string} [p.title='Task added']
 * @param {string} [p.caption='Route to Eagle Run · Tower 7']   pass '' to hide
 * @param {string|HTMLElement|null} [p.icon='check']            icon name, a custom element, or null to hide
 */
export function Toast({ title = 'Task added', caption = 'Route to Eagle Run · Tower 7', icon = 'check' } = {}) {
  const el = document.createElement('div');
  el.className = 'ds-toast';
  el.setAttribute('role', 'status');
  if (icon) el.append(typeof icon === 'string' ? Icon({ name: icon, size: 'large', className: 'ds-toast__icon' }) : icon);
  const text = document.createElement('div');
  text.className = 'ds-toast__text';
  text.append(p('ds-toast__title text-body-strong', title));
  if (caption) text.append(p('ds-toast__caption text-caption', caption));
  el.append(text);
  return el;
}

const p = (c, t) => { const e = document.createElement('p'); e.className = c; e.textContent = t; return e; };
