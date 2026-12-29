import data from './emoji-data.js';
import { search, searchable } from './search.js';

const ALL = data.split('\n').map((line) => {
  const [emoji, name, keywords] = line.split('|');
  return { emoji, ...searchable(name, keywords) };
});

const COUNTRY_FLAG = /^\p{Regional_Indicator}/u;

/** Emoji matching every word typed so far, best first. Windows has no pictures for country flags. */
export const searchEmoji = (query, { limit = 100, flags = true } = {}) =>
  search(ALL.filter((e) => flags || !COUNTRY_FLAG.test(e.emoji)), query, limit);

const NAMES = new Map(ALL.map((e) => [e.emoji, e.name]));
export const emojiName = (emoji) => NAMES.get(emoji) ?? emoji;
