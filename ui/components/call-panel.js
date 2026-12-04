import { IconButton } from './icon-button.js';
import { TextStack } from './text-stack.js';
import { Button } from './button.js';

const DEFAULTS = {
  incoming:   { title: 'Call from HQ', caption: 'Disappears in 5 sec' },
  connecting: { title: 'HQ Dispatch',  caption: 'Connecting…' },
  active:     { title: 'HQ Dispatch',  caption: '00:12' },
};

/**
 * Call Panel — Figma 218:915
 * Composes IconButton (call), TextStack (title + caption; Active adds a StatusDot) and voice-label Buttons.
 * Incoming: “Dismiss” + focused “Pick up”. Connecting / Active: “End call”.
 * @param {object} p
 * @param {'incoming'|'connecting'|'active'} [p.state='incoming']
 * @param {string} [p.title]      default per state ('Call from HQ' | 'HQ Dispatch')
 * @param {string} [p.caption]    default per state ('Disappears in 5 sec' | 'Connecting…' | call timer '00:12')
 * @param {Function} [p.onPickUp] @param {Function} [p.onDismiss] @param {Function} [p.onEnd]
 */
export function CallPanel({ state = 'incoming', title, caption, onPickUp, onDismiss, onEnd } = {}) {
  const d = DEFAULTS[state] || DEFAULTS.incoming;
  const el = document.createElement('div');
  el.className = 'ds-call-panel';
  el.dataset.state = state;

  const caller = document.createElement('div');
  caller.className = 'ds-call-panel__caller';
  caller.append(
    IconButton({ icon: 'call', label: 'Call' }),
    TextStack({ eyebrow: null, title: title ?? d.title, body: null, caption: caption ?? d.caption, statusDot: state === 'active' ? 'available' : false }),
  );

  const actions = document.createElement('div');
  actions.className = 'ds-call-panel__actions';
  if (state === 'incoming') {
    actions.append(
      Button({ label: '“Dismiss”', onClick: onDismiss }),
      Button({ label: '“Pick up”', state: 'focused', onClick: onPickUp }),
    );
  } else {
    actions.append(Button({ label: '“End call”', onClick: onEnd }));
  }
  el.append(caller, actions);
  return el;
}
