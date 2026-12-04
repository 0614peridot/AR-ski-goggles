import { CallPanel } from '../../components/call-panel.js';
import { frame } from '../frame.js';
export default {
  title: 'Call Panel', nodeId: '218:915',
  render: () => frame(['incoming', 'connecting', 'active'].map((state) => CallPanel({ state }))),
};
