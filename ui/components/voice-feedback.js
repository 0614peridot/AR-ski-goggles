import { Icon } from './icon.js';

/**
 * Voice Feedback — Figma 218:803
 * Pill that echoes the voice channel: a green mic + "Listening…" while the mic is open,
 * then the recognised command (in quotes) once it has been understood.
 * @param {object} p
 * @param {'listening'|'recognized'} [p.state='listening']
 * @param {string} [p.text='“Pick up”']          recognised command (state=recognized)
 * @param {string} [p.listeningText='Listening…'] label while listening
 */
export function VoiceFeedback({ state = 'listening', text = '“Pick up”', listeningText = 'Listening…' } = {}) {
  const el = document.createElement('div');
  el.className = 'ds-voice-feedback';
  el.dataset.state = state;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.append(Icon({ name: 'mic', size: 'large', className: 'ds-voice-feedback__mic' }));
  const t = document.createElement('p');
  const recognized = state === 'recognized';
  t.className = `ds-voice-feedback__text ${recognized ? 'text-body-strong' : 'text-body'}`;
  t.textContent = recognized ? text : listeningText;
  el.append(t);
  return el;
}
