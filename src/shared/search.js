// Finding things by name, for the lists of emoji and shapes.
export const words = (text) => text.toLowerCase().split(/[^\p{L}\p{N}+]+/u).filter(Boolean);

/** What the search needs to know about one thing. */
export const searchable = (name, keywords) => ({ name, inName: words(name), keywords: words(keywords) });

/** Everything that matches each word typed so far, best first. */
export function search(all, query, limit = 100) {
  const wanted = words(query);
  if (!wanted.length) return [];
  const score = ({ name, inName, keywords }) => {
    let total = name.toLowerCase() === wanted.join(' ') ? -10 : 0;
    for (const w of wanted) {
      if (inName.includes(w)) total += inName[0] === w ? 0 : 1;
      else if (keywords.includes(w)) total += 2;
      else if (inName.some((x) => x.startsWith(w))) total += 3;
      else if (keywords.some((x) => x.startsWith(w))) total += 4;
      else return Infinity;
    }
    return total;
  };
  return all.map((e) => ({ ...e, score: score(e) }))
    .filter((e) => e.score < Infinity)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit);
}
