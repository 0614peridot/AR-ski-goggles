/** Helper: a Figma-like variant frame. frame([...nodes], { column, light, gap, width }) */
export function frame(children, { column = false, light = false, gap, width, className = '' } = {}) {
  const f = document.createElement('div');
  f.className = ['gallery-frame', column && 'gallery-frame--column', light && 'gallery-frame--light', className].filter(Boolean).join(' ');
  if (gap != null) f.style.gap = `${gap}px`;
  if (width != null) f.style.width = `${width}px`;
  f.append(...children);
  return f;
}
