import { MenuItem } from '../../components/menu-item.js';
import { frame } from '../frame.js';
const POSITIONS = ['focused', 'near-left', 'near-right', 'far-left', 'far-right'];
export default {
  title: 'Menu Item', nodeId: '195:84',
  render: () => { const f = frame(POSITIONS.map((position) => MenuItem({ position })), { light: true, gap: 32 }); f.style.padding = '32px'; return f; },
};
