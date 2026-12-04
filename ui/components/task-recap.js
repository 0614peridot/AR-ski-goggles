import { Icon } from './icon.js';
import { InfoChip } from './info-chip.js';

/**
 * Task Recap — Figma 278:2265
 * Completion summary: check + "Task complete" (Heading 3) with a caption, then a row of recap Info Chips.
 * @param {object} p
 * @param {string} [p.title='Task complete']
 * @param {string} [p.caption='Returning to idle in 5 sec']
 * @param {{label:string, icon:string}[]} [p.chips]
 */
export function TaskRecap({
  title = 'Task complete', caption = 'Returning to idle in 5 sec',
  chips = [{ label: 'Photo 1', icon: 'photo' }, { label: 'High', icon: 'warning' }, { label: 'Chloe arriving', icon: 'navigation' }],
} = {}) {
  const el = document.createElement('div');
  el.className = 'ds-task-recap';
  el.setAttribute('role', 'status');

  const header = document.createElement('div');
  header.className = 'ds-task-recap__header';
  const text = document.createElement('div');
  text.className = 'ds-task-recap__text';
  const t = document.createElement('p'); t.className = 'ds-task-recap__title text-heading-3'; t.textContent = title;
  const c = document.createElement('p'); c.className = 'ds-task-recap__caption text-caption'; c.textContent = caption;
  text.append(t, c);
  header.append(Icon({ name: 'check', size: 'large' }), text);

  const row = document.createElement('div');
  row.className = 'ds-task-recap__chips';
  row.append(...chips.map((ch) => InfoChip(ch)));

  el.append(header, row);
  return el;
}
