// The Changelog page: made when it is first opened.
import { CHANGELOG } from '../shared/changelog.js';

const LISTS = [['added', 'New'], ['better', 'Better'], ['fixed', 'Fixed']];

function make(tag, text, className = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  el.className = className;
  return el;
}

export function showChangelog(root) {
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  root.replaceChildren(...CHANGELOG.map((entry, i) => {
    const el = document.createElement('article');
    const heading = make('h2', entry.version), when = make('time', day.format(new Date(entry.date)));
    when.dateTime = entry.date;
    if (!i) heading.append(make('span', 'This version', 'badge'));
    heading.append(when);
    el.append(heading, make('h3', entry.title));
    if (entry.note) el.append(make('p', entry.note));
    for (const [key, label] of LISTS) {
      if (!entry[key]) continue;
      const list = document.createElement('ul');
      list.append(...entry[key].map((text) => make('li', text)));
      const part = make('div', '', `changes ${key}`);
      part.append(make('b', label), list);
      el.append(part);
    }
    return el;
  }));
}
