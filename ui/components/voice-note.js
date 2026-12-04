import { TranscriptLine } from './transcript-line.js';
import { Icon } from './icon.js';
import { StatusDot } from './status-dot.js';
import { InfoChip } from './info-chip.js';
import { Button } from './button.js';

export const INCIDENT_PHOTO = new URL('../assets/voice-note/incident-photo.jpg', import.meta.url).href;

const STATES = {
  recording: { icon: 'mic', label: 'Voice note · Live transcript', live: true, time: '00:04',
    transcript: '“Adult skier, left knee injury. Conscious and…”', secondary: '“Cancel”', primary: '“Done”' },
  saved: { icon: 'check', label: 'Voice note saved', live: false, time: '00:09',
    transcript: '“Adult skier, left knee injury. Conscious and alert. Needs toboggan.”', secondary: '“Re-record”', primary: '“Set severity”' },
};

/**
 * Voice Note — Figma 270:1623 (State=Recording 270:1582 · State=Saved 270:1602)
 * Card shown while recording / after saving a voice note: header, photo + live transcript, location chip, two voice buttons.
 * @param {object} p
 * @param {'recording'|'saved'} [p.state='recording']   Recording shows a red live dot next to the timer.
 * @param {string} [p.time]            timer text ('00:04')
 * @param {string} [p.speaker='You']   caption above the transcript
 * @param {string} [p.transcript]      quoted transcript
 * @param {string} [p.image]           thumbnail URL (defaults to the bundled incident photo)
 * @param {string} [p.location='Eagle Run · Tower 7']
 * @param {string} [p.hint='Rotate dial · press to select']
 * @param {string} [p.secondaryLabel]  left button ('“Cancel”' / '“Re-record”')
 * @param {string} [p.primaryLabel]    right, focused button ('“Done”' / '“Set severity”')
 * @param {Function} [p.onSecondary] @param {Function} [p.onPrimary]
 */
export function VoiceNote({
  state = 'recording', time, speaker = 'You', transcript, image = INCIDENT_PHOTO,
  location = 'Eagle Run · Tower 7', hint = 'Rotate dial · press to select',
  secondaryLabel, primaryLabel, onSecondary, onPrimary,
} = {}) {
  const s = STATES[state] || STATES.recording;
  const el = div('ds-voice-note');
  el.dataset.state = state;

  const header = div('ds-voice-note__header');
  header.append(Icon({ name: s.icon, size: 'medium' }), text('ds-voice-note__meta text-caption', s.label));
  if (s.live) header.append(StatusDot({ tone: 'danger' }));
  header.append(text('ds-voice-note__meta text-caption', time ?? s.time));

  const footer = div('ds-voice-note__footer');
  footer.append(InfoChip({ label: location }), text('ds-voice-note__meta text-caption', hint));

  el.append(header, Attachment({ image, speaker, quote: transcript ?? s.transcript }), footer,
    Actions(secondaryLabel ?? s.secondary, primaryLabel ?? s.primary, onSecondary, onPrimary));
  return el;
}

/**
 * Shared thumbnail + quote block (also used by ReportCard).
 * @param {object} p @param {string} p.image @param {string} [p.speaker] @param {string} p.quote @param {'default'|'small'} [p.size]
 */
export function Attachment({ image = INCIDENT_PHOTO, speaker, quote, size = 'default' } = {}) {
  const el = div(`ds-attachment${size === 'small' ? ' ds-attachment--small' : ''}`);
  const img = document.createElement('img');
  img.className = 'ds-attachment__thumb';
  img.src = image; img.alt = '';
  const line = TranscriptLine({ speaker, text: quote, state: 'current' });
  if (!speaker) line.querySelector('.ds-transcript-line__speaker').remove();
  el.append(img, line);
  return el;
}

/** Shared two-button row: secondary (default) + primary (focused). */
export function Actions(secondary, primary, onSecondary, onPrimary) {
  const el = div('ds-actions');
  el.append(Button({ label: secondary, onClick: onSecondary }), Button({ label: primary, state: 'focused', onClick: onPrimary }));
  return el;
}

const div = (c) => { const d = document.createElement('div'); d.className = c; return d; };
const text = (c, t) => { const p = document.createElement('p'); p.className = c; p.textContent = t; return p; };
