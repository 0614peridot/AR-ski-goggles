import { VoiceNote } from '../../components/voice-note.js';
import { frame } from '../frame.js';
export default {
  title: 'Voice Note', nodeId: '270:1623',
  render: () => frame([VoiceNote({ state: 'recording' }), VoiceNote({ state: 'saved' })], { width: 1352 }),
};
