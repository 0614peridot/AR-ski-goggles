export const ICONS = ['call','map','message','photo','task','chevron','mic','call-end','location','check','navigation','arrow-right','warning','broadcast','speaker'];

/** Icon({ name, size?: 32|'large'|'medium'|'small' }) → <span class="icon icon--name"> */
export function Icon({ name, size, className = '' } = {}) {
  const el = document.createElement('span');
  el.className = ['icon', `icon--${name}`, size && size !== 32 ? `icon--${size}` : '', className].filter(Boolean).join(' ');
  el.setAttribute('aria-hidden', 'true');
  return el;
}
