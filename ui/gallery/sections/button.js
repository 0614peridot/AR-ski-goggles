import { Button } from '../../components/button.js';
import { frame } from '../frame.js';
const STATES = ['default', 'focused', 'disabled', 'inverse', 'solid'];
export default {
  title: 'Button', nodeId: '194:147',
  render: () => frame([...STATES.map((state) => Button({ size: 'large', state })), ...STATES.map((state) => Button({ size: 'small', state }))], { width: 1000 }),
};
