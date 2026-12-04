import { Button } from './button.js';
import { IconButton } from './icon-button.js';
import { TextStack } from './text-stack.js';

const SAMPLE_PHOTO = new URL('../assets/capture-panel/photo-thumbnail.jpg', import.meta.url).href;

const STATES = {
  ready:    { eyebrow: 'Photo · Camera ready', title: 'Take photo',     secondary: '“Cancel”', primary: '“Capture”' },
  captured: { eyebrow: 'Photo captured',       title: 'Add voice note', secondary: '“Retake”', primary: '“Record”' },
};

/**
 * Capture Panel — Figma 270:1575
 * Bottom pill for the photo flow. Ready = photo IconButton + Text Stack; Captured = 96px photo thumbnail + Text Stack.
 * Actions: a default (secondary) and a focused (primary, R-dial target) voice Button.
 * @param {object} p
 * @param {'ready'|'captured'} [p.state='ready']
 * @param {string} [p.photo]       captured: thumbnail src (defaults to a sample photo)
 * @param {string} [p.eyebrow] @param {string} [p.title] @param {string} [p.caption='Rotate dial · press to select']
 * @param {string} [p.secondaryLabel] @param {string} [p.primaryLabel]  voice labels, in quotes
 * @param {Function} [p.onSecondary] @param {Function} [p.onPrimary] @param {Function} [p.onCamera]
 */
export function CapturePanel({ state = 'ready', photo = SAMPLE_PHOTO, caption = 'Rotate dial · press to select', onSecondary, onPrimary, onCamera, ...props } = {}) {
  const d = { ...STATES[state], ...props };
  const el = div('ds-capture-panel');
  el.dataset.state = state;

  const info = div('ds-capture-panel__info');
  if (state === 'captured') {
    const img = document.createElement('img');
    img.className = 'ds-capture-panel__thumbnail';
    img.src = photo; img.alt = 'Captured photo';
    info.append(img);
  } else {
    info.append(IconButton({ icon: 'photo', label: 'Camera', onClick: onCamera }));
  }
  info.append(TextStack({ eyebrow: d.eyebrow, title: d.title, body: null, caption }));

  const actions = div('ds-capture-panel__actions');
  actions.append(
    Button({ label: d.secondaryLabel ?? d.secondary, state: 'default', onClick: onSecondary }),
    Button({ label: d.primaryLabel ?? d.primary, state: 'focused', onClick: onPrimary }),
  );
  el.append(info, actions);
  return el;
}

const div = (c) => { const e = document.createElement('div'); e.className = c; return e; };
