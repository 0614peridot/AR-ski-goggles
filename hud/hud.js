/** HUD stage: a 1920×1080 design-space overlay scaled to the viewport, with animated slots. */
const W = 1920, H = 1080;

export function createHud(root = document.body) {
  const hud = document.createElement('div');
  hud.id = 'hud';
  const stage = document.createElement('div');
  stage.className = 'hud-stage';
  const world = slot('hud-slot--world'); // world-anchored AR layer (path on the snow, markers)
  const status = slot('hud-slot--status');
  const stack = slot('hud-slot--stack');
  const menu = slot('hud-slot--menu'); // global menu, drawn over the stack (which is hidden while it is open)
  stage.append(world, status, stack, menu);
  hud.append(stage);
  root.append(hud);

  const fit = () => stage.style.setProperty('--hud-scale', Math.min(window.innerWidth / W, window.innerHeight / H));
  fit();
  window.addEventListener('resize', fit);

  return {
    root: hud, stage, size: { width: W, height: H },
    world, status, stack, menu,
    /** Replace a slot's content. animate=false swaps instantly (state change inside the same panel). */
    async set(target, nodes, { animate = true } = {}) {
      const next = [].concat(nodes || []).filter(Boolean);
      const prev = [...target.children];
      // Only the latest set() on a slot may write it: an older call still fading out must not land last
      // and wipe newer content (that left the HUD empty after quick inputs).
      const seq = (target._seq = (target._seq || 0) + 1);
      if (animate && prev.length) await Promise.all(prev.map(leave));
      if (target._seq !== seq) return;
      target.replaceChildren(...next);
      if (animate) next.forEach(enter);
    },
    /** Append under the current content (e.g. voice feedback under the call panel). */
    add(target, node) { target.append(node); enter(node); return node; },
    async remove(node) { if (!node?.isConnected) return; await leave(node); node.remove(); },
  };
}

const slot = (c) => { const d = document.createElement('div'); d.className = `hud-slot ${c}`; return d; };
const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function enter(el) {
  if (reduce()) return;
  el.animate([{ opacity: 0, translate: '0 -8px' }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function leave(el) {
  if (reduce()) return Promise.resolve();
  const a = el.animate([{ opacity: 1 }, { opacity: 0, translate: '0 -8px' }], { duration: 160, easing: 'ease-in', fill: 'forwards' });
  // Never let a missed animation event stall the scenario.
  return Promise.race([a.finished.catch(() => {}), new Promise((r) => setTimeout(r, 220))]);
}
