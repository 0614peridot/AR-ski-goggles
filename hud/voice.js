/**
 * Voice commands — "confirm" plus the voice labels on screen ("capture", "send report", "make a call"…).
 *
 * Two engines, same API:
 *  - 'vosk' (default): Vosk speech recognition compiled to WebAssembly (vosk-browser), running entirely in the
 *    browser with a small English model served from this site (voice/…tar.gz, ~41 MB, cached after the first
 *    load). No cloud service, no key, works offline — and in browsers whose built-in recogniser is missing or
 *    blocked (Quest Browser, Brave, Arc…). A grammar limits it to the command phrases, so it is accurate.
 *  - 'web' (?voice=web): the browser's built-in Web Speech API (Chrome sends audio to Google).
 *
 * Both need a secure context (https or localhost) and microphone permission. VR can't show the permission
 * prompt, so the mic is opened by a click / key press before entering VR.
 */
const VOSK_SCRIPT = 'https://cdn.jsdelivr.net/npm/vosk-browser@0.0.8/dist/vosk.js';
const VOSK_MODEL = new URL('../voice/vosk-model-small-en-us-0.15.tar.gz', import.meta.url).href;

/** Words the recogniser commonly hears for "confirm". */
const CONFIRM = /\b(confirm(ed|s)?|conform|confirmation)\b/i;

/**
 * @param {object} o
 * @param {(cmd: string, heard: string) => void} o.onCommand   cmd = 'confirm' or one of o.phrases
 * @param {string[]} [o.phrases]   extra lower-case phrases to listen for (longest match wins)
 * @param {'vosk'|'web'} [o.engine='vosk']
 * @param {(text: string, final: boolean) => void} [o.onHeard]   everything recognised (for display / debugging)
 * @param {(state: 'unsupported'|'off'|'loading'|'listening'|'denied'|'error', detail?: string) => void} [o.onState]
 */
export function createVoice({ onCommand, onState = () => {}, onHeard = () => {}, phrases = [], engine = 'vosk' }) {
  const extra = [...phrases].sort((a, b) => b.length - a.length)
    .map((p) => [p, new RegExp(`\\b${p.replace(/[-\s]+/g, '[-\\s]?')}\\b`, 'i')]);
  const match = (t) => (CONFIRM.test(t) ? 'confirm' : extra.find(([, re]) => re.test(t))?.[0]);

  let lastFire = 0;
  const fire = (cmd, heard) => {
    const now = performance.now();
    if (now - lastFire < 1200) return false; // one command per utterance
    lastFire = now;
    onCommand(cmd, heard);
    return true;
  };

  const make = engine === 'web' ? webSpeech : vosk;
  return make({ match, fire, onState, onHeard, phrases });
}

// ── Vosk (WebAssembly, on-device) ─────────────────────────────────────────────
function vosk({ match, fire, onState, onHeard, phrases }) {
  const supported = !!(navigator.mediaDevices?.getUserMedia && (window.AudioContext || window.webkitAudioContext) && window.WebAssembly);
  if (!supported) { onState('unsupported'); return stub(); }

  let wanted = false;
  let ctx = null, stream = null, node = null, recognizer = null, model = null;
  let firedThisUtterance = false;

  // Only these words can be recognised; anything else becomes [unk].
  const grammar = JSON.stringify([...new Set(['confirm', 'pick up', ...phrases.map((p) => p.replace(/-/g, ' '))]), '[unk]']);

  async function start() {
    if (wanted) return;
    wanted = true;
    try {
      onState('loading', 'mic');
      // getUserMedia first, while we still have the click's user activation.
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
      onState('loading', 'model'); // permission granted; the model may still be downloading
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      await ctx.resume();
      // Headsets suspend audio when the immersive session starts or the page is hidden: wake it up again.
      ctx.onstatechange = () => { if (wanted && ctx?.state === 'suspended') ctx.resume().catch(() => {}); };
      // The mic can be taken away (entering VR, another app): reopen it.
      stream.getAudioTracks()[0]?.addEventListener('ended', () => { if (wanted) { wanted = false; teardown(); start(); } });
      if (!model) { await loadScript(VOSK_SCRIPT); model = await window.Vosk.createModel(VOSK_MODEL); }
      if (!wanted) return teardown();
      recognizer = new model.KaldiRecognizer(ctx.sampleRate, grammar);
      recognizer.on('partialresult', (m) => {
        const t = (m.result?.partial || '').replace(/\[unk\]/g, '').trim();
        if (t) onHeard(t, false);
        const cmd = !firedThisUtterance && match(t);
        if (cmd && fire(cmd, t)) firedThisUtterance = true;
      });
      recognizer.on('result', (m) => {
        const t = (m.result?.text || '').replace(/\[unk\]/g, '').trim();
        if (t) onHeard(t, true);
        const cmd = !firedThisUtterance && match(t);
        if (cmd) fire(cmd, t);
        firedThisUtterance = false; // utterance ended
      });
      const src = ctx.createMediaStreamSource(stream);
      node = ctx.createScriptProcessor(4096, 1, 1);
      node.onaudioprocess = (e) => { try { recognizer?.acceptWaveform(e.inputBuffer); } catch {} };
      const mute = ctx.createGain(); mute.gain.value = 0; // keep the processor pulled without echoing the mic
      src.connect(node); node.connect(mute); mute.connect(ctx.destination);
      onState('listening');
    } catch (e) {
      wanted = false;
      teardown();
      onState(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied' : 'error', e?.message || String(e));
    }
  }

  function teardown() {
    try { node?.disconnect(); } catch {}
    try { recognizer?.remove(); } catch {}
    stream?.getTracks().forEach((t) => t.stop());
    ctx?.close().catch(() => {});
    node = recognizer = stream = ctx = null;
  }
  function stop() { wanted = false; teardown(); onState('off'); }

  /** Resume audio after the browser suspended it (call on XR session start / page visible). */
  function resume() { if (wanted && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }

  return { supported: true, start, stop, resume, toggle() { wanted ? stop() : start(); }, get on() { return wanted; } };
}

function loadScript(src) {
  if (window.Vosk) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error(`could not load ${src}`));
    document.head.append(s);
  });
}

// ── Web Speech API (browser built-in) ─────────────────────────────────────────
function webSpeech({ match, fire, onState }) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) { onState('unsupported'); return stub(); }

  const rec = new Recognition();
  rec.lang = 'en-US';
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 3;

  let wanted = false; // user wants the mic on (restart after the service ends a session)
  let running = false;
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
      const cmd = match(r[0].transcript) || match(heard);
      if (!cmd) continue;
      firedFor.add(i);
      fire(cmd, r[0].transcript.trim());
    }
  };

  function start() { wanted = true; if (!running) try { rec.start(); } catch {} }
  function stop() { wanted = false; try { rec.stop(); } catch {} }

  return { supported: true, start, stop, resume() {}, toggle() { wanted ? stop() : start(); }, get on() { return wanted; } };
}

function stub() { return { supported: false, start() {}, stop() {}, resume() {}, toggle() {}, get on() { return false; } }; }
