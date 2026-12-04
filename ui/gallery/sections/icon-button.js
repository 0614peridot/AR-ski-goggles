import { IconButton } from '../../components/icon-button.js';
import { frame } from '../frame.js';
export default {
  title: 'Icon Button', nodeId: '193:59',
  render: () => frame([['large', 'default'], ['large', 'focused'], ['small', 'default'], ['small', 'focused']].map(([size, state]) => IconButton({ size, state }))),
};
