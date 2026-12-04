/** StatusDot({ tone: 'available'|'warning'|'caution'|'danger'|'offline' }) */
export function StatusDot({ tone = 'available' } = {}) {
  const el = document.createElement('span');
  el.className = 'ds-status-dot';
  el.dataset.tone = tone;
  el.setAttribute('aria-hidden', 'true');
  return el;
}
