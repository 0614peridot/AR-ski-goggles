import { NavPanel } from './nav-panel.js';

/**
 * Status Bar — Figma 231:1622 ("consition")
 * Top HUD strip, 720px wide. Left half (right-aligned): temperature, time. Right half: battery, run duration.
 * Island=Navigation puts a compact Nav Panel in the centre between the halves.
 * @param {object} p
 * @param {'none'|'navigation'} [p.island='none']
 * @param {string} [p.temperature='23°F']
 * @param {string} [p.time='12:23 PM']
 * @param {string} [p.battery='82%']
 * @param {string} [p.duration='3 h 12 min']
 * @param {string} [p.navSummary='0.4 mi · 1 min']  island=navigation only
 */
export function StatusBar({
  island = 'none', temperature = '23°F', time = '12:23 PM', battery = '82%', duration = '3 h 12 min', navSummary = '0.4 mi · 1 min',
} = {}) {
  const el = div('ds-status-bar');
  el.dataset.island = island;

  const left = div('ds-status-bar__side ds-status-bar__side--left');
  left.append(value(temperature), value(time));

  const right = div('ds-status-bar__side');
  const bat = div('ds-status-bar__battery');
  const glyph = div('ds-status-bar__battery-icon');
  glyph.setAttribute('aria-hidden', 'true');
  bat.append(glyph, value(battery));
  right.append(bat, value(duration));

  el.append(left);
  if (island === 'navigation') el.append(NavPanel({ state: 'compact', summary: navSummary }));
  el.append(right);
  return el;
}

const div = (c) => { const e = document.createElement('div'); e.className = c; return e; };
const value = (t) => { const p = document.createElement('p'); p.className = 'ds-status-bar__value text-heading-3'; p.textContent = t; return p; };
