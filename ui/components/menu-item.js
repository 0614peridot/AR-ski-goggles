import { IconButton } from './icon-button.js';

/**
 * Menu Item — Figma 195:84
 * One slot of the dial carousel. Focused = expanded pill with title + hint.
 * Near/Far = items beside it, smaller and fading outward (gradient + opacity) — depth instead of borders.
 * @param {object} p
 * @param {string} [p.icon='call']            icon name (ui/icons)
 * @param {string} [p.title='Call']           Heading 3 title (focused only; also the accessible label)
 * @param {string} [p.description='Press dial to select']   caption hint (focused only)
 * @param {boolean} [p.showDescription=true]
 * @param {'focused'|'near-left'|'near-right'|'far-left'|'far-right'} [p.position='focused']
 * @param {Function} [p.onClick]
 */
export function MenuItem({ icon = 'call', title = 'Call', description = 'Press dial to select', showDescription = true, position = 'focused', onClick } = {}) {
  const el = document.createElement('div');
  el.className = 'ds-menu-item';
  el.dataset.position = position;
  const far = position.startsWith('far');
  const btn = IconButton({ icon, size: far ? 'small' : 'large', label: title, onClick });
  btn.classList.add('ds-menu-item__button');
  el.append(btn);
  if (position === 'focused') {
    const text = document.createElement('div');
    text.className = 'ds-menu-item__text';
    text.append(p('ds-menu-item__title text-heading-3', title));
    if (showDescription && description) text.append(p('ds-menu-item__description text-caption', description));
    el.append(text);
  }
  return el;
}

function p(className, t) {
  const el = document.createElement('p');
  el.className = className;
  el.textContent = t;
  return el;
}
