import { Icon, ICONS } from '../../components/icon.js';
import { frame } from '../frame.js';
export default { title: 'Icons', nodeId: '214:797', render: () => frame(ICONS.map((name) => Icon({ name })), { gap: 24 }) };
