import { StatusBar } from '../../components/status-bar.js';
import { frame } from '../frame.js';
export default {
  title: 'Status Bar (consition)', nodeId: '231:1622',
  render: () => frame([StatusBar({ island: 'none' }), StatusBar({ island: 'navigation' })], { column: true }),
};
