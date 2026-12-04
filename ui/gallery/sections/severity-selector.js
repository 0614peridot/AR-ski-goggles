import { SeveritySelector, SEVERITY_LEVELS } from '../../components/severity-selector.js';
import { frame } from '../frame.js';
export default {
  title: 'Severity Selector', nodeId: '270:1950',
  render: () => frame(SEVERITY_LEVELS.map((level) => SeveritySelector({ level })), { width: 2200 }),
};
