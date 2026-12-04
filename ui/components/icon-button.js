import { Icon } from './icon.js';

/** Icon Button — Figma 193:59. IconButton({ icon='call', size='large'|'small', state='default'|'focused', label }) */
export function IconButton({ icon = 'call', size = 'large', state = 'default', label, onClick } = {}) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `ds-icon-button ds-icon-button--${size}`;
  el.dataset.state = state;
  el.setAttribute('aria-label', label || icon);
  el.append(Icon({ name: icon }));
  if (onClick) el.addEventListener('click', onClick);
  return el;
}
