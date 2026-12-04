import { ArMarker } from '../../components/ar-marker.js';
import { frame } from '../frame.js';
export default {
  title: 'AR Marker', nodeId: '226:1309',
  render: () => { const f = frame(['destination', 'incident', 'colleague'].map((type) => ArMarker({ type }))); f.style.alignItems = 'flex-start'; return f; },
};
