// A list to choose one thing from, with a search: for emoji and for shapes. Used by the screenshot editor
// and, in windows of their own, while drawing on the screen. With the name 'emoji', the page has
// #emoji, #emoji-search and #emoji-list, and each choice has data-emoji.

/**
 * columns:      choices in a row
 * placeholder:  in the empty search box
 * load():       gets { groups: [{ name, list }], find(query), label(item), id(item), face(item) }, once it is first needed
 * nothing:      what to say when nothing is found
 * pasted(text): the id of what was pasted in the search box, or null
 * current():    the id in use
 * choose(id):   called with the choice; the list has closed by then
 * closed():     the list was closed, with or without choosing
 * drag(id, e, state): the choice is dragged off the list. `state` is 'move', 'drop' or 'cancel';
 *               it is 'cancel' as long as the mouse is still over the list
 */
export function createListPanel({ name, columns, placeholder, load, nothing, pasted = () => null, current, choose, closed = () => {}, drag = null }) {
  const $ = (id) => document.getElementById(id);
  const panel = $(name), search = $(`${name}-search`), box = $(`${name}-list`);
  search.placeholder = placeholder;
  panel.classList.add('list-panel');
  panel.style.setProperty('--columns', columns);
  let choices = []; // the buttons on show
  let data = null;

  const escaped = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const grid = (list) => `<div class="grid">${list.map((item) => {
    const id = data.id(item), label = escaped(data.label(item));
    return `<button data-${name}="${id}" title="${label}" aria-label="${label}"${id === current() ? ' class="on"' : ''}>${data.face(item)}</button>`;
  }).join('')}</div>`;

  /** The usual ones, or whatever matches the search. */
  async function list() {
    data ??= await load();
    const query = search.value.trim(), found = query && data.find(query);
    box.innerHTML = !query ? data.groups.map((group) => `<h2>${group.name}</h2>${grid(group.list)}`).join('')
      : found.length ? `<h2>Enter picks the first one</h2>${grid(found)}` : `<h2>${nothing}</h2>`;
    box.scrollTop = 0;
    choices = [...panel.querySelectorAll(`[data-${name}]`)];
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

  function pick(id) {
    close();
    choose(id);
  }

  // ----------------------------------------------------- dragging one off the list

  let held = null; // { id, el, x, y, moving }
  const over = (e) => { const r = panel.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  function release(e, state) {
    if (!held) return;
    const { id, moving } = held;
    held = null;
    panel.classList.remove('dragging');
    if (!moving) return;
    window.addEventListener('click', (c) => c.stopPropagation(), { capture: true, once: true }); // this was no click
    setTimeout(() => window.dispatchEvent(new Event('click'))); // if there is none
    drag(id, e, state === 'drop' && over(e) ? 'cancel' : state);
  }
  if (drag) {
    panel.addEventListener('pointerdown', (e) => {
      const el = e.target.closest(`[data-${name}]`);
      if (el && e.button === 0) held = { id: el.dataset[name], el, x: e.clientX, y: e.clientY, moving: false };
    });
    panel.addEventListener('pointermove', (e) => {
      if (!held) return;
      if (!held.moving) {
        if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 6) return;
        held.moving = true;
        held.el.setPointerCapture(e.pointerId); // also outside this window
        panel.classList.add('dragging');
      }
      drag(held.id, e, over(e) ? 'cancel' : 'move');
    });
    panel.addEventListener('pointerup', (e) => release(e, 'drop'));
    panel.addEventListener('pointercancel', (e) => release(e, 'cancel'));
  }

  panel.addEventListener('click', (e) => {
    const el = e.target.closest(`[data-${name}]`);
    if (el) pick(el.dataset[name]);
  });
  function searched() {
    const id = pasted(search.value);
    if (id) pick(id);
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
      if (held?.moving) release(e, 'cancel');
      else if (search.value) { search.value = ''; list(); search.focus(); } else close();
    } else if (typing) {
      if (e.key === 'ArrowDown') { e.preventDefault(); choices[0]?.focus(); }
      if (e.key === 'Enter' && search.value.trim() && choices[0]) { e.preventDefault(); pick(choices[0].dataset[name]); }
    } else {
      const at = choices.indexOf(e.target);
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key];
      if (step) { e.preventDefault(); (choices[at + step] ?? (step === -columns ? search : null))?.focus(); }
      // Typing goes on in the search box.
      else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) search.focus();
    }
  });

  return { open, close, get isOpen() { return !panel.hidden; } };
}
