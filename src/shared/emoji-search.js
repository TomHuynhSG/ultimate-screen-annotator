import data from './emoji-data.js';

const words = (text) => text.toLowerCase().split(/[^\p{L}\p{N}+]+/u).filter(Boolean);
const ALL = data.split('\n').map((line) => {
  const [emoji, name, keywords] = line.split('|');
  return { emoji, name, inName: words(name), keywords: words(keywords) };
});

const COUNTRY_FLAG = /^\p{Regional_Indicator}/u;

/** Emoji matching every word typed so far, best first. Windows has no pictures for country flags. */
export function searchEmoji(query, { limit = 100, flags = true } = {}) {
  const wanted = words(query);
  if (!wanted.length) return [];
  const score = ({ name, inName, keywords }) => {
    let total = name === wanted.join(' ') ? -10 : 0;
    for (const w of wanted) {
      if (inName.includes(w)) total += inName[0] === w ? 0 : 1;
      else if (keywords.includes(w)) total += 2;
      else if (inName.some((x) => x.startsWith(w))) total += 3;
      else if (keywords.some((x) => x.startsWith(w))) total += 4;
      else return Infinity;
    }
    return total;
  };
  return ALL.filter((e) => flags || !COUNTRY_FLAG.test(e.emoji))
    .map((e) => ({ ...e, score: score(e) }))
    .filter((e) => e.score < Infinity)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit);
}

const NAMES = new Map(ALL.map((e) => [e.emoji, e.name]));
export const emojiName = (emoji) => NAMES.get(emoji) ?? emoji;
