import { CapturePanel } from '../../components/capture-panel.js';
import { frame } from '../frame.js';
export default {
  title: 'Capture Panel', nodeId: '270:1575',
  render: () => { const f = frame([CapturePanel({ state: 'ready' }), CapturePanel({ state: 'captured' })]); f.style.alignItems = 'flex-start'; return f; },
};
