/**
 * Scenario timeline helper — cancellable sleeps plus "gates".
 *
 * A gate is a point where the storyboard moves on to the next frame. By default it waits for the user's
 * next press (controller A / trigger, Enter, "confirm", "next"), so nothing advances on its own.
 * In auto mode (?autoplay) a gate is just a timer, which is how the hands-free demo runs.
 *
 * Every frame function is wrapped with live(): entering a frame bumps `run`, which cancels whatever the
 * previous frame was still doing (streaming text, pending timers, an open gate).
 */
const CANCEL = new Error('cancelled');

export function createFlow({ auto = false } = {}) {
  let run = 0;
  let pending = null; // { id, resolve } of the open gate

  const flow = {
    auto,
    get run() { return run; },
    /** Cancel the current timeline. */
    bump() { pending = null; return ++run; },
    sleep(ms, id) { return new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej(CANCEL)), ms)); },
    /** Wait for the next press (or `ms` in auto mode). */
    gate(id, ms = 2500) {
      if (auto) return flow.sleep(ms, id);
      if (id !== run) return Promise.reject(CANCEL);
      return new Promise((resolve) => { pending = { id, resolve }; });
    },
    get waiting() { return !!pending && pending.id === run; },
    /** Open the current gate. Returns false when nothing is waiting (the press is for a button instead). */
    advance() {
      if (!flow.waiting) return false;
      const p = pending; pending = null; p.resolve();
      return true;
    },
    /** Wrap a frame: a fresh run each time it is entered; cancellation is swallowed.
     *  `guard` (optional) is checked first, so a call that doesn't apply leaves the running frame alone. */
    live(fn, guard) {
      return async (...args) => {
        if (guard && !guard(...args)) return;
        const id = flow.bump();
        try { await fn(id, ...args); } catch (e) { if (e !== CANCEL) throw e; }
      };
    },
  };
  return flow;
}
