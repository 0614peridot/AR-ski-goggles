import { WalkiePanel } from '../../components/walkie-panel.js';
import { frame } from '../frame.js';
export default {
  title: 'Walkie Panel', nodeId: '226:1370',
  render: () => frame([WalkiePanel({ state: 'talking' }), WalkiePanel({ state: 'receiving' })]),
};
