/**
 * Voice commands — Web Speech API (SpeechRecognition), always listening once started.
 * Recognises "confirm" anywhere in an utterance (interim results too, so it reacts while you are still speaking).
 *
 * Needs a secure context (https or localhost) and microphone permission. The permission prompt can't be
 * shown inside an immersive VR session, so start it (click / V) before entering VR. Recognition runs in
 * the browser vendor's speech service (Chrome: Google), so it needs a network connection.
 */
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

/** Words the recogniser commonly hears for "confirm". */
const CONFIRM = /\b(confirm(ed|s)?|conform|confirmation)\b/i;

/**
 * @param {object} o
 * @param {(cmd: 'confirm', heard: string) => void} o.onCommand
 * @param {(state: 'unsupported'|'off'|'listening'|'denied'|'error', detail?: string) => void} [o.onState]
 */
export function createVoice({ onCommand, onState = () => {} }) {
  if (!Recognition) { onState('unsupported'); return { supported: false, start() {}, stop() {}, toggle() {}, get on() { return false; } }; }

  const rec = new Recognition();
  rec.lang = 'en-US';
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 3;

  let wanted = false; // user wants the mic on (restart after the service ends a session)
  let running = false;
  let lastFire = 0;
  const firedFor = new Set(); // result indices already acted on (interim + final arrive for the same phrase)

  rec.onstart = () => { running = true; onState('listening'); };
  rec.onend = () => {
    running = false;
    firedFor.clear();
    if (wanted) setTimeout(() => { if (wanted && !running) try { rec.start(); } catch {} }, 250);
    else onState('off');
  };
  rec.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { wanted = false; onState('denied', e.error); }
    else if (e.error !== 'no-speech' && e.error !== 'aborted') onState('error', e.error);
  };
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (firedFor.has(i)) continue;
      const r = e.results[i];
      const heard = [...r].map((a) => a.transcript).join(' | ');
      if (!CONFIRM.test(heard)) continue;
      firedFor.add(i);
      const now = performance.now();
      if (now - lastFire < 1200) continue; // one command per utterance
      lastFire = now;
      onCommand('confirm', r[0].transcript.trim());
    }
  };

  function start() { wanted = true; if (!running) try { rec.start(); } catch {} }
  function stop() { wanted = false; try { rec.stop(); } catch {} }

  return { supported: true, start, stop, toggle() { wanted ? stop() : start(); }, get on() { return wanted; } };
}
