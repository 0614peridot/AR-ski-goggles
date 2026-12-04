import { TextStack } from '../../components/text-stack.js';
import { frame } from '../frame.js';
const items = [];
for (const size of ['default', 'large']) for (const on of ['dark', 'selected']) for (const density of ['compact', 'relaxed']) items.push(TextStack({ size, on, density }));
export default { title: 'Text Stack', nodeId: '219:1239', render: () => { const f = frame(items, { width: 1100, gap: 48 }); f.style.background = '#767676'; f.style.alignItems = 'flex-start'; return f; } };
