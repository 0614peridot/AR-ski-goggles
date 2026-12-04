import { TextStack } from './text-stack.js';
import { InfoChip } from './info-chip.js';
import { StatusDot } from './status-dot.js';
import { Button } from './button.js';

export const SEVERITY_LEVELS = ['low', 'med', 'high', 'critical'];
/** Severity level → StatusDot tone. */
export const SEVERITY_TONE = { low: 'available', med: 'warning', high: 'caution', critical: 'danger' };
const COPY = {
  low: { label: 'Low', title: 'Low severity', body: 'Minor · can self-transport' },
  med: { label: 'Med', title: 'Med severity', body: 'Needs patrol assistance' },
  high: { label: 'High', title: 'High severity', body: 'Urgent · needs toboggan' },
  critical: { label: 'Critical', title: 'Critical severity', body: 'Life-threatening · EMS now' },
};

/**
 * Severity Selector — Figma 270:1950 (Level=Low 270:1624 · Med 270:1713 · High 270:1792 · Critical 270:1871)
 * Segmented 4-option picker in a card. Rotate R dial to move, press to confirm. The selected option is the focused (white) button.
 * @param {object} p
 * @param {'low'|'med'|'high'|'critical'} [p.level='low']
 * @param {string} [p.eyebrow='Severity · rotate R dial']
 * @param {string} [p.location='Eagle Run · Tower 7']
 * @param {string} [p.locationNote='Location attached automatically']
 * @param {string} [p.hint='Press dial to confirm']
 * @param {(level:string)=>void} [p.onChange]   called when an option is clicked
 * @returns {HTMLElement & { setLevel(level:string):void, level:string }}
 */
export function SeveritySelector({
  level = 'low', eyebrow = 'Severity · rotate R dial', location = 'Eagle Run · Tower 7',
  locationNote = 'Location attached automatically', hint = 'Press dial to confirm', onChange,
} = {}) {
  const el = div('ds-severity-selector');
  const content = div('ds-severity-selector__content');
  const stack = TextStack({ eyebrow, title: COPY.low.title, body: COPY.low.body, caption: null });
  const title = stack.querySelector('.ds-text-stack__title');
  const body = stack.querySelector('.ds-text-stack__body');
  content.append(stack, InfoChip({ label: location }), text('ds-severity-selector__note text-caption', locationNote));

  const levels = div('ds-severity-selector__levels');
  levels.setAttribute('role', 'radiogroup');
  const buttons = {};
  for (const lv of SEVERITY_LEVELS) {
    const opt = div('ds-severity-selector__option');
    opt.dataset.level = lv;
    const dot = StatusDot({ tone: SEVERITY_TONE[lv] });
    const btn = Button({ label: COPY[lv].label, onClick: () => { el.setLevel(lv); onChange?.(lv); } });
    btn.classList.add('ds-severity-selector__button');
    btn.setAttribute('role', 'radio');
    buttons[lv] = btn;
    opt.append(dot, btn);
    levels.append(opt);
  }

  const hintRow = div('ds-severity-selector__hint');
  hintRow.append(text('ds-severity-selector__note text-caption', hint));
  el.append(content, levels, hintRow);

  el.setLevel = (lv) => {
    if (!COPY[lv]) return;
    el.dataset.level = lv; el.level = lv;
    title.textContent = COPY[lv].title;
    body.textContent = COPY[lv].body;
    for (const [k, b] of Object.entries(buttons)) {
      b.dataset.state = k === lv ? 'focused' : 'default';
      b.setAttribute('aria-checked', String(k === lv));
    }
  };
  el.setLevel(level);
  return el;
}

const div = (c) => { const d = document.createElement('div'); d.className = c; return d; };
const text = (c, t) => { const p = document.createElement('p'); p.className = c; p.textContent = t; return p; };
