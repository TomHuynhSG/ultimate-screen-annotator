// The list to choose an emoji from, with its search. Used by the screenshot editor and, in a
// window of its own, while drawing on the screen. The page has #emoji, #emoji-search and #emoji-list.
import { EMOJI, emojiIn } from './emoji.js';

/**
 * current():     the emoji in use
 * choose(emoji): called with another one; the list has closed by then
 * closed():      the list was closed, with or without choosing
 */
export function createEmojiPanel({ isMac, current, choose, closed = () => {} }) {
  const $ = (id) => document.getElementById(id);
  const panel = $('emoji'), search = $('emoji-search'), box = $('emoji-list');
  search.placeholder = 'Search, or paste any emoji';
  let choices = []; // the buttons on show
  let names = null; // emoji-search.js, with its long list: only for those who use emoji

  const grid = (list) => `<div class="grid">${list.map((e) =>
    `<button data-emoji="${e}" title="${names.emojiName(e)}" aria-label="${names.emojiName(e)}"${e === current() ? ' class="on"' : ''}>${e}</button>`).join('')}</div>`;

  /** The usual ones, or whatever matches the search. */
  async function list() {
    names ??= await import('./emoji-search.js');
    const query = search.value.trim();
    const found = query && names.searchEmoji(query, { flags: isMac }).map((e) => e.emoji);
    box.innerHTML = !query ? EMOJI.map((group) => `<h2>${group.name}</h2>${grid(group.list)}`).join('')
      : found.length ? `<h2>Enter picks the first one</h2>${grid(found)}` : '<h2>No emoji found. Try another word.</h2>';
    box.scrollTop = 0;
    choices = [...panel.querySelectorAll('[data-emoji]')];
  }

  function open() {
    search.value = '';
    list();
    panel.hidden = false;
    search.focus();
  }

  function close() {
    if (panel.hidden) return;
    if (panel.contains(document.activeElement)) document.activeElement.blur();
    panel.hidden = true;
    closed();
  }

  function pick(emoji) {
    close();
    choose(emoji);
  }

  panel.addEventListener('click', (e) => {
    const el = e.target.closest('[data-emoji]');
    if (el) pick(el.dataset.emoji);
  });
  function searched() {
    const pasted = emojiIn(search.value);
    if (pasted) pick(pasted);
    else list();
  }
  search.addEventListener('input', (e) => { if (!e.isComposing) searched(); });
  search.addEventListener('compositionend', searched);
  panel.addEventListener('keydown', (e) => {
    e.stopPropagation(); // typing must never trigger shortcuts
    if (e.isComposing) return;
    const typing = e.target === search;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (search.value) { search.value = ''; list(); search.focus(); } else close();
    } else if (typing) {
      if (e.key === 'ArrowDown') { e.preventDefault(); choices[0]?.focus(); }
      if (e.key === 'Enter' && search.value.trim() && choices[0]) { e.preventDefault(); pick(choices[0].dataset.emoji); }
    } else {
      const at = choices.indexOf(e.target);
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -10, ArrowDown: 10 }[e.key];
      if (step) { e.preventDefault(); (choices[at + step] ?? (step === -10 ? search : null))?.focus(); }
      // Typing goes on in the search box.
      else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) search.focus();
    }
  });

  return { open, close, get isOpen() { return !panel.hidden; } };
}
