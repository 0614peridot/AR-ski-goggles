import { Contact } from '../../components/contact.js';
import { frame } from '../frame.js';
const VARIANTS = [['available', 'default'], ['available', 'focused'], ['on-duty', 'default'], ['on-duty', 'focused'], ['offline', 'default']];
export default {
  title: 'Contact', nodeId: '194:230',
  render: () => frame(VARIANTS.map(([status, state]) => Contact({ status, state })), { column: true, gap: 16 }),
};
