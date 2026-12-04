import { Contact } from './contact.js';
import { Button } from './button.js';
import { Icon } from './icon.js';

const DEFAULT_CONTACTS = [
  { name: 'Chloe Shin', detail: '0.3 mi', status: 'available', state: 'focused' },
  { name: 'Sam Kowitch', detail: '0.9 mi', status: 'available' },
  { name: 'Bennett Sommer', detail: '1.2 mi', status: 'available' },
  { name: 'Ashley Suh', detail: 'On duty · 0.2 mi', status: 'on-duty' },
  { name: 'Muffi Miyajiwala', status: 'offline' },
];

/**
 * Contact List — Figma 278:2159
 * Container panel: header (Heading 3 title + caption) · list of Contact rows · "View more" solid Button.
 * @param {object} p
 * @param {string} [p.title='Call Colleagues']
 * @param {string} [p.subtitle='Available first · nearest first']
 * @param {Array<Parameters<typeof Contact>[0]>} [p.contacts]   props for each Contact row (one should be state 'focused')
 * @param {string|null} [p.moreLabel='View more']              null hides the button
 * @param {Function} [p.onMore]
 */
export function ContactList({ title = 'Call Colleagues', subtitle = 'Available first · nearest first', contacts = DEFAULT_CONTACTS, moreLabel = 'View more', onMore } = {}) {
  const el = div('ds-contact-list');
  const header = div('ds-contact-list__header');
  header.append(p('ds-contact-list__title text-heading-3', title));
  if (subtitle) header.append(p('ds-contact-list__subtitle text-caption', subtitle));
  el.append(header);

  const list = div('ds-contact-list__list');
  list.setAttribute('role', 'list');
  for (const c of contacts) {
    const row = Contact(c);
    row.setAttribute('role', 'listitem');
    list.append(row);
  }
  el.append(list);

  if (moreLabel) {
    const more = Button({ label: moreLabel, size: 'small', state: 'solid', onClick: onMore });
    more.classList.add('ds-contact-list__more');
    more.prepend(Icon({ name: 'chevron', size: 'medium' }));
    el.append(more);
  }
  return el;
}

const div = (c) => { const d = document.createElement('div'); d.className = c; return d; };
const p = (c, t) => { const e = document.createElement('p'); e.className = c; e.textContent = t; return e; };
