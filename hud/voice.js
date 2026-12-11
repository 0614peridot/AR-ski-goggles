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

/**
 * Small, deliberate aliases for universal confirm.  Keep this list conservative:
 * broad homophones such as "conform" made normal conversation advance the UI.
 */
export const CORE_COMMAND_ALIASES = Object.freeze({
  confirm: 'confirm',
  select: 'confirm',
});

/** Normalise recognition output without turning a sentence containing a command into a command. */
export function normalizeVoicePhrase(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[“”"'’.,!?;:()[\]{}]/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[-_\s]+/g, ' ')
    .trim();
}

/**
 * Build an exact command matcher.  An utterance must be one complete configured
 * phrase (or an explicit alias); unrelated sentences are intentionally ignored.
 */
export function createCommandMatcher(phrases = []) {
  const commands = new Map(Object.entries(CORE_COMMAND_ALIASES));
  for (const phrase of phrases) {
    const normalized = normalizeVoicePhrase(phrase);
    if (normalized) commands.set(normalized, phrase);
  }
  return (heard) => commands.get(normalizeVoicePhrase(heard));
}

/** Vosk marks words outside the grammar as [unk]; any such word invalidates the utterance. */
export function matchVoskUtterance(raw = '', match) {
  const text = String(raw);
  return text.includes('[unk]') ? undefined : match(text);
}

/** Resolve a Vosk final, including its known empty-final behavior on Quest. */
export function resolveVoskCommand(raw = '', partialCandidate, match) {
  const text = String(raw);
  return matchVoskUtterance(text, match) || (!text.trim() ? partialCandidate || undefined : undefined);
}

/**
 * @param {object} o
 * @param {(cmd: string, heard: string) => void} o.onCommand   cmd = 'confirm' or one of o.phrases
 * @param {string[]} [o.phrases]   extra lower-case phrases to listen for (longest match wins)
 * @param {'vosk'|'web'} [o.engine='vosk']
 * @param {(text: string, final: boolean) => void} [o.onHeard]   everything recognised (for display / debugging)
 * @param {(state: 'unsupported'|'off'|'loading'|'listening'|'denied'|'error', detail?: string) => void} [o.onState]
 */
export function createVoice({ onCommand, onState = () => {}, onHeard = () => {}, phrases = [], engine = 'vosk' }) {
  const match = createCommandMatcher(phrases);

  let lastFire = { key: '', at: 0 };
  const fire = (cmd, heard) => {
    const now = performance.now();
    const key = `${cmd}\n${normalizeVoicePhrase(heard)}`;
    if (key === lastFire.key && now - lastFire.at < 1000) return false;
    lastFire = { key, at: now };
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
  let partialCandidate = null;
  // Only these words can be recognised; anything else becomes [unk].
  const grammar = JSON.stringify([
    ...new Set([...Object.keys(CORE_COMMAND_ALIASES), ...phrases.map(normalizeVoicePhrase)].filter(Boolean)),
    '[unk]',
  ]);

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
        const raw = m.result?.partial || '';
        const t = raw.replace(/\[unk\]/g, '').trim();
        if (t) onHeard(t, false);
        partialCandidate = raw.includes('[unk]') ? null : match(t) || null;
      });
      recognizer.on('result', (m) => {
        const raw = m.result?.text || '';
        const t = raw.replace(/\[unk\]/g, '').trim();
        if (t) onHeard(t, true);
        // Act only on a completed utterance. A partial may briefly equal a command
        // before becoming a longer, unrelated sentence. Unknown words also make
        // the whole utterance ineligible: "please confirm" must not become
        // "confirm" merely because the grammar represented "please" as [unk].
        // Some Vosk/Quest combinations emit an exact partial followed by an
        // empty final. Preserve that exact candidate, but never use it when the
        // final contains unknown or additional words.
        const cmd = resolveVoskCommand(raw, partialCandidate, match);
        partialCandidate = null;
        if (cmd) fire(cmd, t);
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
    partialCandidate = null;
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
function webSpeech({ match, fire, onState, onHeard }) {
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
      const primary = r[0]?.transcript?.trim() || '';
      if (primary) onHeard(primary, r.isFinal);
      if (!r.isFinal) continue;
      const alternatives = [...r].map((a) => a.transcript.trim()).filter(Boolean);
      const hit = alternatives.map((heard) => ({ heard, cmd: match(heard) })).find(({ cmd }) => cmd);
      const cmd = hit?.cmd;
      if (!cmd) continue;
      firedFor.add(i);
      fire(cmd, hit.heard);
    }
  };

  function start() { wanted = true; if (!running) try { rec.start(); } catch {} }
  function stop() { wanted = false; try { rec.stop(); } catch {} }

  return { supported: true, start, stop, resume() {}, toggle() { wanted ? stop() : start(); }, get on() { return wanted; } };
}

function stub() { return { supported: false, start() {}, stop() {}, resume() {}, toggle() {}, get on() { return false; } }; }
