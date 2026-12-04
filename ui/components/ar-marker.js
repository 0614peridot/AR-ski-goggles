import { Icon } from './icon.js';
import { TextStack } from './text-stack.js';

const TYPES = {
  destination: { icon: 'location', eyebrow: null,            title: 'Eagle Run · Tower 7',      caption: '0.6 mi' },
  incident:    { icon: 'warning',  eyebrow: 'Reported fall', title: 'Eagle Run · Tower 7',      caption: '120 ft' },
  colleague:   { icon: 'navigation', eyebrow: 'Live location', title: 'Chloe · 0.3 mi · ~2 min', caption: 'On the way', statusDot: 'available' },
};

/**
 * AR Marker — Figma 226:1309
 * World-anchored marker: a 48px badge on a 96px beam (the beam's foot is the anchor point in the world),
 * with a container label to its right.
 * @param {object} p
 * @param {'destination'|'incident'|'colleague'} [p.type='destination']
 *        destination = white badge + location · incident = danger badge + warning · colleague = available badge + navigation
 * @param {string} [p.eyebrow]  defaults per type (none for destination)
 * @param {string} [p.title]
 * @param {string} [p.caption]  distance / status
 * @param {string|boolean} [p.statusDot]  dot before the caption (colleague default: 'available')
 * @param {string} [p.icon]     override badge icon
 */
export function ArMarker({ type = 'destination', ...props } = {}) {
  const d = { ...TYPES[type], ...props };
  const el = div('ds-ar-marker');
  el.dataset.type = type;

  const anchor = div('ds-ar-marker__anchor');
  const badge = div('ds-ar-marker__badge');
  badge.append(Icon({ name: d.icon }));
  anchor.append(badge, div('ds-ar-marker__beam'));

  const label = div('ds-ar-marker__label');
  label.append(TextStack({ eyebrow: d.eyebrow, title: d.title, body: null, caption: d.caption, statusDot: d.statusDot }));

  el.append(anchor, label);
  return el;
}

const div = (c) => { const e = document.createElement('div'); e.className = c; return e; };
