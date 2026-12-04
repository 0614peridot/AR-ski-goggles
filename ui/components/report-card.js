import { SEVERITY_TONE } from './severity-selector.js';
import { StatusDot } from './status-dot.js';
import { InfoChip } from './info-chip.js';
import { Attachment, Actions, INCIDENT_PHOTO } from './voice-note.js';

const LABEL = { low: 'Low', med: 'Med', high: 'High', critical: 'Critical' };

/**
 * Report Card — Figma 270:1951
 * Final review before sending an incident to HQ: severity eyebrow, title, photo + note, location, "Retake" / "Send report".
 * Reuses the .ds-attachment and .ds-actions blocks from voice-note.css.
 * @param {object} p
 * @param {'low'|'med'|'high'|'critical'} [p.level='high']   colours the header dot (see severity-selector.css)
 * @param {string} [p.eyebrow]        defaults to 'Incident report · <Level> severity'
 * @param {string} [p.title='Ready to send to HQ']
 * @param {string} [p.note]           quoted transcript
 * @param {string} [p.image]          thumbnail URL
 * @param {string} [p.location='Eagle Run · Tower 7']
 * @param {string} [p.secondaryLabel='“Retake”'] @param {string} [p.primaryLabel='“Send report”']
 * @param {Function} [p.onSecondary] @param {Function} [p.onPrimary]
 */
export function ReportCard({
  level = 'high', eyebrow, title = 'Ready to send to HQ',
  note = '“Adult skier, left knee injury. Conscious and alert. Needs toboggan.”', image = INCIDENT_PHOTO,
  location = 'Eagle Run · Tower 7', secondaryLabel = '“Retake”', primaryLabel = '“Send report”', onSecondary, onPrimary,
} = {}) {
  const el = div('ds-report-card');
  el.dataset.level = level;
  const content = div('ds-report-card__content');
  const header = div('ds-report-card__header');
  const dot = StatusDot({ tone: SEVERITY_TONE[level] });
  header.append(dot, text('ds-report-card__eyebrow text-caption-strong', eyebrow ?? `Incident report · ${LABEL[level] || level} severity`));
  content.append(header, text('ds-report-card__title text-heading-3', title),
    Attachment({ image, quote: note, size: 'small' }), InfoChip({ label: location }));
  el.append(content, Actions(secondaryLabel, primaryLabel, onSecondary, onPrimary));
  return el;
}

const div = (c) => { const d = document.createElement('div'); d.className = c; return d; };
const text = (c, t) => { const p = document.createElement('p'); p.className = c; p.textContent = t; return p; };
