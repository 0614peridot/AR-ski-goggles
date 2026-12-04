import { TranscriptLine } from '../../components/transcript-line.js';
import { frame } from '../frame.js';
export default {
  title: 'Transcript Line', nodeId: '218:922',
  render: () => frame([TranscriptLine({ state: 'current' }), TranscriptLine({ state: 'past' })], { column: true }),
};
