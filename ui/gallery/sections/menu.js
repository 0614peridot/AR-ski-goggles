import { Menu, MENU_ITEMS } from '../../components/menu.js';
import { frame } from '../frame.js';
export default {
  title: 'Menu', nodeId: '195:330',
  render: () => { const f = frame(MENU_ITEMS.map(({ id }) => Menu({ focus: id })), { column: true, light: true, gap: 32 }); f.style.padding = '40px'; return f; },
};
