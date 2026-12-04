import { Icon } from './icon.js';

/**
 * Audio Cue — Figma 270:1990
 * Pill that annotates a sound the system plays (chime, spoken confirmation).
 * @param {object} p
 * @param {string} [p.text='Chime + “Report sent to HQ”']
 */
export function AudioCue({ text = 'Chime + “Report sent to HQ”' } = {}) {
  const el = document.createElement('div');
  el.className = 'ds-audio-cue';
  el.append(Icon({ name: 'speaker', size: 'large' }));
  const t = document.createElement('p');
  t.className = 'ds-audio-cue__text text-body-strong';
  t.textContent = text;
  el.append(t);
  return el;
}
