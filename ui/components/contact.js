import { Button } from './button.js';
import { StatusDot } from './status-dot.js';

const TONE = { available: 'available', 'on-duty': 'danger', offline: 'offline' };

/**
 * Contact — Figma 194:230
 * Colleague row for Call / Message lists. Status dot: available (green) · on duty (red, busy) · offline (gray, no action).
 * Focused row inverts to white and its action switches to the Inverse button.
 * @param {object} p
 * @param {string} [p.name='Chloe Shin']
 * @param {string} [p.detail]                         caption under the name; defaults to '0.3 mi' (available) / 'On duty' (on-duty). Never shown when offline.
 * @param {'available'|'on-duty'|'offline'} [p.status='available']
 * @param {'default'|'focused'} [p.state='default']   offline has no focused variant
 * @param {boolean} [p.showDetail=true]
 * @param {boolean} [p.showAction=true]
 * @param {string} [p.actionLabel='“Make a Call”']   voice label of the action Button
 * @param {Function} [p.onAction]
 */
export function Contact({
  name = 'Chloe Shin', detail, status = 'available', state = 'default',
  showDetail = true, showAction = true, actionLabel = '“Make a Call”', onAction,
} = {}) {
  const offline = status === 'offline';
  if (offline) state = 'default';
  const el = document.createElement('div');
  el.className = 'ds-contact';
  Object.assign(el.dataset, { status, state });

  el.append(StatusDot({ tone: TONE[status] || 'available' }));
  const text = document.createElement('div');
  text.className = 'ds-contact__text';
  text.append(p('ds-contact__name text-body-strong', name));
  if (!offline && showDetail) text.append(p('ds-contact__detail text-caption', detail ?? (status === 'on-duty' ? 'On duty' : '0.3 mi')));
  el.append(text);

  if (!offline && showAction) {
    const action = Button({ label: actionLabel, size: 'small', state: state === 'focused' ? 'inverse' : 'disabled', onClick: onAction });
    action.classList.add('ds-contact__action');
    el.append(action);
  }
  return el;
}

function p(className, text) {
  const el = document.createElement('p');
  el.className = className;
  el.textContent = text;
  return el;
}
