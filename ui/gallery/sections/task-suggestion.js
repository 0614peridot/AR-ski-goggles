import { TaskSuggestion } from '../../components/task-suggestion.js';
import { frame } from '../frame.js';
export default {
  title: 'Task Suggestion', nodeId: '218:1021',
  render: () => { const f = frame([TaskSuggestion({ focus: 'primary' }), TaskSuggestion({ focus: 'secondary' })]); f.style.alignItems = 'flex-start'; return f; },
};
