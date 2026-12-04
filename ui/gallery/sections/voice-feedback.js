import { VoiceFeedback } from '../../components/voice-feedback.js';
import { frame } from '../frame.js';
export default {
  title: 'Voice Feedback', nodeId: '218:803',
  render: () => frame([VoiceFeedback({ state: 'listening' }), VoiceFeedback({ state: 'recognized' })]),
};
