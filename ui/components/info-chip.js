import { Icon } from './icon.js';

/** Info Chip — Figma 218:788. InfoChip({ label, icon='location' }) */
export function InfoChip({ label = 'Eagle Run · Tower 7', icon = 'location' } = {}) {
  const el = document.createElement('span');
  el.className = 'ds-info-chip';
  if (icon) el.append(Icon({ name: icon, size: 'medium' }));
  const t = document.createElement('span');
  t.className = 'text-body-strong';
  t.textContent = label;
  el.append(t);
  return el;
}
