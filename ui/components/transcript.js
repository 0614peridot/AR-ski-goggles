import { Icon } from './icon.js';
import { InfoChip } from './info-chip.js';
import { TranscriptLine } from './transcript-line.js';

/**
 * Transcript — Figma 218:923
 * Live call transcript panel: "Live transcript" header (mic), the latest lines, and an optional location chip.
 * The newest line is shown as `current`; every earlier line becomes `past`.
 * @param {object} p
 * @param {{speaker:string,text:string}[]} [p.lines]   oldest first
 * @param {string|null} [p.chip='Eagle Run · Tower 7'] Info Chip label (null hides it)
 * @param {string} [p.chipIcon='location']
 * @param {string} [p.title='Live transcript']
 * @param {number} [p.maxLines=3]                      older lines are dropped when exceeded
 * @returns {HTMLElement & { addLine(line:{speaker:string,text:string}): HTMLElement, clear(): void, setChip(label:string|null): void }}
 */
export function Transcript({
  lines = [
    { speaker: 'HQ', text: 'Reported fall on Eagle Run, near tower 7.' },
    { speaker: 'You', text: 'Copy. How many involved?' },
    { speaker: 'HQ', text: 'One skier, conscious. Please check the scene.' },
  ],
  chip = 'Eagle Run · Tower 7', chipIcon = 'location', title = 'Live transcript', maxLines = 3,
} = {}) {
  const el = document.createElement('section');
  el.className = 'ds-transcript';
  el.setAttribute('aria-label', title);

  const header = document.createElement('div');
  header.className = 'ds-transcript__header';
  const label = document.createElement('p');
  label.className = 'ds-transcript__title text-caption';
  label.textContent = title;
  header.append(Icon({ name: 'mic', size: 'medium' }), label);

  const list = document.createElement('div');
  list.className = 'ds-transcript__lines';
  list.setAttribute('aria-live', 'polite');

  el.append(header, list);

  let chipEl = null;
  el.setChip = (text) => {
    chipEl?.remove(); chipEl = null;
    if (text) { chipEl = InfoChip({ label: text, icon: chipIcon }); el.append(chipEl); }
  };
  el.addLine = ({ speaker, text }) => {
    list.querySelectorAll('.ds-transcript-line').forEach((l) => { l.dataset.state = 'past'; });
    const line = TranscriptLine({ speaker, text, state: 'current' });
    list.append(line);
    while (maxLines > 0 && list.children.length > maxLines) list.firstElementChild.remove();
    return line;
  };
  el.clear = () => list.replaceChildren();

  lines.forEach((l) => el.addLine(l));
  el.setChip(chip);
  return el;
}
