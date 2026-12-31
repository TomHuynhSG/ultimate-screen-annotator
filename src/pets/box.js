// The pet box: drag a pet, treat or ball onto the screen, or click it to send it in.
// As the care bar it belongs to one pet: treats and toys for it, a trick, and going home.
import { PARTY_LIST, PETS, TOY_LIST, TREATS, petById } from '../shared/pets.js';
import { ICONS } from '../shared/icons.js';
import { petImage, thingImage } from './paint.js';

const { pets } = window.annotator;
const bar = document.getElementById('bar'), frame = document.getElementById('frame');
const NEEDS = [['food', 'Food'], ['energy', 'Energy'], ['fun', 'Fun'], ['company', 'Cuddles']];
let look = null, built = null;

function make(tag, className, ...children) {
  const el = Object.assign(document.createElement(tag), { className });
  el.append(...children);
  return el;
}

function picture(image, zoom, crop = { x: 0, y: 0, width: image.width, height: image.height }) {
  const el = make('canvas', '');
  Object.assign(el, { width: crop.width, height: crop.height });
  Object.assign(el.style, { width: `${crop.width * zoom}px`, height: `${crop.height * zoom}px` });
  el.getContext('2d').drawImage(image, -crop.x, -crop.y);
  return el;
}

function button(className, label, data, ...content) {
  const el = make('button', className, ...content);
  el.title = label;
  el.setAttribute('aria-label', label);
  Object.assign(el.dataset, data);
  return el;
}

const icon = (html) => { const el = make('span', ''); el.innerHTML = html; el.style.display = 'grid'; return el; };
const PORTRAIT = { x: 6, y: 6, width: 36, height: 38 };

/** A picture of a thing, small enough for its button. */
function small(name) {
  const image = thingImage(name);
  return picture(image, Math.min(2, 26 / image.height, 30 / image.width));
}

function things(list, best) {
  return list.map(({ id, art = id, label, hint }) =>
    button(`take${id === best ? ' best' : ''}`, `${label}${id === best ? ', the favourite' : ''}: click to give, or drag${hint ? ` (${hint})` : ''}`, { take: id }, small(art)));
}

/** Buttons for things to play together. */
const games = (list) => list.map(({ id, label, icon: name, min }) => { const el = button('', `${label} (${min} pets or more)`, { order: 'play', what: id }, small(name), label); el.dataset.min = min; return el; });

function build() {
  bar.className = look.mode;
  if (look.mode === 'box') {
    bar.replaceChildren(
      make('div', 'head', make('span', '', make('b', '', 'Drag a pet onto the screen')), button('close', 'Close', { order: 'close' }, '✕')),
      make('div', 'pets', ...PETS.map((p) => button('take', `${look.names[p.id]}: drag onto the screen, or click`, { take: `pet:${p.id}` }, picture(petImage(p.id, { body: 'sit' }), 2, PORTRAIT), look.names[p.id]))),
      make('div', 'label', 'Treats and toys'),
      make('div', 'things treats', ...things(TREATS)),
      make('div', 'things toys', ...things(TOY_LIST)),
      make('div', 'together',
        make('div', 'label', 'Play together'),
        make('div', 'games', ...games(PARTY_LIST.filter((g) => !g.long))),
        make('div', 'label', 'Big projects, 3 to 4 minutes each'),
        make('div', 'games big', ...games(PARTY_LIST.filter((g) => g.long)))),
      make('div', 'clearing',
        button('tidy', 'Clear treats and toys; the pets stay', { order: 'tidy' }, 'Clear treats and toys'),
        button('clear', 'Clear all pets, treats and toys', { order: 'clear' }, 'Clear all pets')),
    );
    return;
  }
  const { favourite } = petById(look.care.id);
  bar.replaceChildren(
    make('div', 'head', make('span', '', make('b', 'name'), make('span', 'doing')), make('span', 'friend')),
    make('div', 'needs', ...NEEDS.map(([id, label]) => { const el = make('div', '', label, make('i', '')); el.dataset.need = id; return el; })),
    make('div', 'things treats', ...things(TREATS, favourite),
      button('', 'Do a trick', { order: 'trick' }, picture(thingImage('star'), 3)),
      button('home', 'Send home', { order: 'home' }, icon(ICONS.home))),
    make('div', 'things toys', ...things(TOY_LIST)),
  );
}

pets.onBar((next) => {
  look = next;
  const wanted = next.mode === 'box' ? `box ${JSON.stringify(next.names)}` : next.care.id;
  if (wanted !== built) { build(); built = wanted; }
  if (next.mode === 'box') {
    for (const el of bar.querySelectorAll('.pets button')) el.classList.toggle('out', next.out.includes(el.dataset.take.slice(4)));
    for (const el of bar.querySelectorAll('.games button')) el.disabled = next.out.length < Number(el.dataset.min);
    bar.querySelector('.together').hidden = next.out.length < 2;
    // Both stay in place while there is something to clear, so that nothing moves under the mouse.
    bar.querySelector('.clearing').hidden = !next.out.length && !next.things;
    bar.querySelector('.tidy').disabled = !next.things;
    bar.querySelector('.clear').disabled = !next.out.length;
  } else {
    bar.querySelector('.name').textContent = next.care.name;
    bar.querySelector('.doing').textContent = ` · ${next.care.doing}`;
    const { friend } = next.care;
    bar.querySelector('.friend').textContent = friend ? `♥ ${friend.name}` : '';
    bar.querySelector('.friend').title = friend ? `Best friend: ${friend.name}` : '';
    for (const el of bar.querySelectorAll('[data-need]')) {
      const level = next.care.needs[el.dataset.need];
      el.style.setProperty('--level', `${Math.round(level * 100)}%`);
      el.style.setProperty('--tone', level > 0.5 ? '#6cc79f' : level > 0.25 ? '#ffd21f' : '#ff7a6b');
    }
  }
  report();
});

function report() {
  frame.style.zoom = 1;
  frame.style.zoom = Math.min(1, screen.availHeight / frame.getBoundingClientRect().height); // on a low screen all of it is smaller
  const { width, height } = frame.getBoundingClientRect();
  pets.barSize(width, height);
}

let press = null; // { what, x, y, dragging }
bar.addEventListener('pointerdown', (e) => {
  if (e.button === 0) finish(e); // the last one, if its end was never heard of
  const el = e.target.closest('[data-take]');
  if (!el || e.button !== 0) return;
  press = { what: el.dataset.take, x: e.clientX, y: e.clientY, dragging: false };
  bar.setPointerCapture(e.pointerId);
});
bar.addEventListener('pointermove', (e) => {
  if (press && !(e.buttons & 1)) finish(e);
  if (!press || press.dragging || Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) return;
  press.dragging = true;
  pets.take(press.what);
});
function finish(e) {
  if (!press) return;
  const { what, dragging } = press;
  press = null;
  if (dragging) pets.release();
  else if (e.type === 'pointerup') pets.order({ order: 'send', what, id: look.care?.id ?? null });
}
bar.addEventListener('pointerup', finish);
bar.addEventListener('pointercancel', finish);
bar.addEventListener('lostpointercapture', finish); // the system can take the mouse away, and then there is no pointerup
bar.addEventListener('click', (e) => {
  const el = e.target.closest('[data-order]');
  if (el) pets.order({ order: el.dataset.order, what: el.dataset.what ?? null, id: look.care?.id ?? null });
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

pets.barReady();
