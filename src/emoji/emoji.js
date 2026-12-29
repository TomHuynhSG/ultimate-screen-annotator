// The list of emoji beside the toolbar, while drawing on the screen. See main/list-window.js.
import { createEmojiPanel } from '../shared/emoji-panel.js';

const api = window.annotator;
let emoji = null;
const panel = createEmojiPanel({
  isMac: api.isMac,
  current: () => emoji,
  choose: api.emoji.choose,
  closed: api.emoji.close,
});
api.emoji.onOpen((current) => { emoji = current; panel.open(); });
window.addEventListener('contextmenu', (e) => e.preventDefault());
api.emoji.ready();
