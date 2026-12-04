import { NavPanel } from '../../components/nav-panel.js';
import { frame } from '../frame.js';
export default {
  title: 'Nav Panel', nodeId: '226:1268',
  render: () => { const f = frame([NavPanel({ state: 'expanded' }), NavPanel({ state: 'compact' })]); f.style.alignItems = 'flex-start'; return f; },
};
