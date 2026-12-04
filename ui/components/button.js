import { Icon } from './icon.js';

/**
 * Button — Figma 194:147
 * @param {object} p
 * @param {string} p.label            Voice label, written in quotes: '“Pick up”'
 * @param {'large'|'small'} [p.size='large']
 * @param {'default'|'focused'|'disabled'|'inverse'|'solid'} [p.state='default']
 * @param {string} [p.eyebrow]        optional caption above the label
 * @param {string} [p.description]    optional caption below the label
 * @param {string} [p.leadingIcon]    icon name (24px)
 * @param {string} [p.trailingIcon]   icon name (20px), e.g. 'chevron'
 */
export function Button({ label = '“Pick up”', size = 'large', state = 'default', eyebrow, description, leadingIcon, trailingIcon, onClick } = {}) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `ds-button ds-button--${size}`;
  el.dataset.state = state;
  if (state === 'disabled') el.disabled = true;

  if (leadingIcon) el.append(Icon({ name: leadingIcon, size: 'large' }));
  const text = document.createElement('span');
  text.className = 'ds-button__text';
  if (eyebrow) text.append(span('ds-button__eyebrow text-caption-strong', eyebrow));
  text.append(span('ds-button__label text-body', label));
  if (description) text.append(span('ds-button__description text-caption', description));
  el.append(text);
  if (trailingIcon) el.append(Icon({ name: trailingIcon, size: 'medium' }));
  if (onClick) el.addEventListener('click', onClick);
  return el;
}

function span(className, text) {
  const s = document.createElement('span');
  s.className = className;
  s.textContent = text;
  return s;
}
