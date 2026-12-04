import { IconButton } from './icon-button.js';
import { StatusDot } from './status-dot.js';

const DEFAULTS = {
  talking:   { speaker: 'You', text: '“On scene at Eagle Run T7.”' },
  receiving: { speaker: 'HQ',  text: '“Copy. Chloe is 0.3 mi from you.”' },
};

/**
 * Walkie Panel — Figma 226:1370
 * Walkie (L Press) = push-to-talk to All Patrol + HQ.
 * Talking: hold L Press → focused (white) icon button + red dot + title “You” + live transcript.
 * Receiving: default (gray) icon button + green dot + title = speaker name + last line, auto-hides.
 * No hold-in-line state; live audio, no “sent” confirmation — the panel disappears on release.
 * @param {object} p
 * @param {'talking'|'receiving'} [p.state='talking']
 * @param {string} [p.speaker]   title; default 'You' (talking) | 'HQ' (receiving)
 * @param {string} [p.text]      live transcript / last line, in quotes
 */
export function WalkiePanel({ state = 'talking', speaker, text } = {}) {
  const d = DEFAULTS[state] || DEFAULTS.talking;
  const talking = state === 'talking';
  const el = document.createElement('div');
  el.className = 'ds-walkie-panel';
  el.dataset.state = state;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');

  const stack = document.createElement('div');
  stack.className = 'ds-walkie-panel__text';
  const head = document.createElement('div');
  head.className = 'ds-walkie-panel__head';
  head.append(p('ds-walkie-panel__title text-heading-3', speaker ?? d.speaker), StatusDot({ tone: talking ? 'danger' : 'available' }));
  stack.append(head, p('ds-walkie-panel__body text-body', text ?? d.text));

  el.append(IconButton({ icon: 'broadcast', state: talking ? 'focused' : 'default', label: talking ? 'Talking' : 'Receiving' }), stack);
  return el;
}

const p = (c, t) => { const e = document.createElement('p'); e.className = c; e.textContent = t; return e; };
