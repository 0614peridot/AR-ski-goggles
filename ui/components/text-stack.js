import { Icon } from './icon.js';
import { StatusDot } from './status-dot.js';

/**
 * Text Stack — Figma 219:1239. Pass null/'' to hide a role.
 * @param {object} p
 * @param {string} [p.eyebrow] @param {string} [p.title] @param {string} [p.body] @param {string} [p.caption]
 * @param {'default'|'large'} [p.size='default']   title: Heading 3 | Heading 2
 * @param {'dark'|'selected'} [p.on='dark']
 * @param {'compact'|'relaxed'} [p.density='compact']
 * @param {string} [p.eyebrowIcon]                  16px icon before the eyebrow
 * @param {string|boolean} [p.statusDot]            dot before the caption; string = tone
 * @param {'primary'|'secondary'|'disabled'} [p.bodyTone='primary']
 */
export function TextStack({
  eyebrow = 'Suggested from call', title = 'Check incident', body = 'Reported fall on Eagle Run', caption = 'Disappears in 5 sec',
  size = 'default', on = 'dark', density = 'compact', eyebrowIcon, statusDot, bodyTone = 'primary',
} = {}) {
  const el = div('ds-text-stack');
  Object.assign(el.dataset, { size, on, density });
  const head = div('ds-text-stack__head');
  if (eyebrow) {
    const row = div('ds-text-stack__row');
    if (eyebrowIcon) row.append(Icon({ name: eyebrowIcon, size: 'small' }));
    row.append(text('ds-text-stack__eyebrow text-caption-strong', eyebrow));
    head.append(row);
  }
  if (title) head.append(text(`ds-text-stack__title ${size === 'large' ? 'text-heading-2' : 'text-heading-3'}`, title));
  if (body) { const b = text('ds-text-stack__body text-body', body); b.dataset.tone = bodyTone; head.append(b); }
  el.append(head);
  if (caption) {
    const row = div('ds-text-stack__row');
    if (statusDot) row.append(StatusDot({ tone: typeof statusDot === 'string' ? statusDot : 'available' }));
    row.append(text('ds-text-stack__caption text-caption', caption));
    el.append(row);
  }
  return el;
}

const div = (c) => { const d = document.createElement('div'); d.className = c; return d; };
const text = (c, t) => { const p = document.createElement('p'); p.className = c; p.textContent = t; return p; };
