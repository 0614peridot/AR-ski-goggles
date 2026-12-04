/**
 * Transcript Line — Figma 218:922
 * One utterance in a live call transcript: speaker (Caption Strong, secondary) over the spoken text (Body).
 * @param {object} p
 * @param {string} [p.speaker='HQ']
 * @param {string} [p.text]
 * @param {'current'|'past'} [p.state='current']   current = latest line (primary); past = earlier line (disabled)
 */
export function TranscriptLine({ speaker = 'HQ', text = 'Reported fall on Eagle Run, near tower 7.', state = 'current' } = {}) {
  const el = document.createElement('div');
  el.className = 'ds-transcript-line';
  el.dataset.state = state;
  const s = document.createElement('p');
  s.className = 'ds-transcript-line__speaker text-caption-strong';
  s.textContent = speaker;
  const t = document.createElement('p');
  t.className = 'ds-transcript-line__text text-body';
  t.textContent = text;
  el.append(s, t);
  return el;
}
