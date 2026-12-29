// The list to choose an emoji from. See list-panel.js.
import { EMOJI, emojiIn } from './emoji.js';
import { createListPanel } from './list-panel.js';

/** current(), choose(emoji) and closed(): as in list-panel.js. */
export const createEmojiPanel = ({ isMac, ...rest }) => createListPanel({
  name: 'emoji',
  columns: 10,
  placeholder: 'Search, or paste any emoji',
  nothing: 'No emoji found. Try another word.',
  pasted: emojiIn,
  async load() {
    const { emojiName, searchEmoji } = await import('./emoji-search.js'); // with its long list: only for those who use emoji
    return {
      groups: EMOJI, id: (e) => e, face: (e) => e, label: emojiName,
      find: (query) => searchEmoji(query, { flags: isMac }).map((e) => e.emoji),
    };
  },
  ...rest,
});
