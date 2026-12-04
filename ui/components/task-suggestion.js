import { TextStack } from './text-stack.js';
import { InfoChip } from './info-chip.js';
import { Button } from './button.js';

/**
 * Task Suggestion — Figma 218:1021
 * A task suggested from the call: Text Stack (eyebrow · title · secondary body), Info Chip, and two voice buttons.
 * Focus picks which button holds the R-dial focus (inverted white fill).
 * @param {object} p
 * @param {'primary'|'secondary'} [p.focus='primary']  primary → accept button focused; secondary → dismiss button focused
 * @param {string} [p.eyebrow='Suggested from call']
 * @param {string} [p.title='Check incident']
 * @param {string} [p.body='Reported fall · requested by HQ']
 * @param {string|null} [p.chip='Eagle Run · Tower 7'] @param {string} [p.chipIcon='location']
 * @param {string} [p.dismissLabel='“Skip”'] @param {string} [p.acceptLabel='“Add & Go”']
 * @param {Function} [p.onDismiss] @param {Function} [p.onAccept]
 */
export function TaskSuggestion({
  focus = 'primary', eyebrow = 'Suggested from call', title = 'Check incident', body = 'Reported fall · requested by HQ',
  chip = 'Eagle Run · Tower 7', chipIcon = 'location', dismissLabel = '“Skip”', acceptLabel = '“Add & Go”', onDismiss, onAccept,
} = {}) {
  const el = document.createElement('div');
  el.className = 'ds-task-suggestion';
  el.dataset.focus = focus;

  const content = document.createElement('div');
  content.className = 'ds-task-suggestion__content';
  content.append(TextStack({ eyebrow, title, body, caption: null, bodyTone: 'secondary' }));
  if (chip) content.append(InfoChip({ label: chip, icon: chipIcon }));

  const actions = document.createElement('div');
  actions.className = 'ds-task-suggestion__actions';
  actions.append(
    Button({ label: dismissLabel, state: focus === 'secondary' ? 'focused' : 'default', onClick: onDismiss }),
    Button({ label: acceptLabel, state: focus === 'primary' ? 'focused' : 'default', onClick: onAccept }),
  );

  el.append(content, actions);
  return el;
}
