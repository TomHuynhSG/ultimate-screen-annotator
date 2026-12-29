// Runs the pets' world and shows it. The main process says where they may go and where the mouse is.
import { paint } from './paint.js';
import { World } from './world.js';

const { pets } = window.annotator;
const canvas = document.getElementById('stage'), ctx = canvas.getContext('2d');
export const world = new World(); // for the tests
let place = null;
let asked = 0;     // number of the last thing the main process asked for
let started = false; // something has been here
let running = true;  // a next frame is on its way
const told = {};   // what the main process knows already

/** Send only what changed. */
function tell(what, value) {
  const text = JSON.stringify(value);
  if (told[what] === text) return;
  told[what] = text;
  pets[what](value);
}

const whole = (scale) => Math.max(1, Math.round(scale * devicePixelRatio)) / devicePixelRatio; // keeps the pixels even

pets.onPlace((next) => {
  const before = place;
  place = next;
  Object.assign(world, { thoughts: next.thoughts, careBar: next.careBar, mood: next.mood, surprises: next.surprises, names: next.names });
  world.passive = next.passive;
  world.setScale(whole(next.scale));
  if (!before || before.display !== next.display) world.arrive(next.area);
  else if (JSON.stringify(before.area) !== JSON.stringify(next.area)) world.setArea(next.area, { ride: before.shared && next.shared });
  if (!next.mirrored || !before?.mirrored) told.picture = null; // a new presentation window starts empty
  if (!next.asleep && !running) { running = true; requestAnimationFrame(frame); }
});
pets.onCursor(({ x, y, overBar, laser }) => {
  world.setCursor({ x, y }, overBar);
  world.laser = laser;
});
pets.onDo(({ do: what, number, ...data }) => {
  asked = number;
  started = true;
  switch (what) {
    case 'take': world.take(data.what, { x: data.x, y: data.y }); break;
    case 'release': world.released(); break;
    case 'send': world.send(data.what, data.id); break;
    case 'play': world.play(data.what); break;
    case 'trick': world.trick(data.id); break;
    case 'home': world.sendHome(data.id); break;
    case 'clear': world.clear(); break;
    case 'tidy': world.tidy(); break;
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  world.pressed({ x: e.clientX, y: e.clientY });
});
canvas.addEventListener('pointerup', () => world.released());
canvas.addEventListener('pointercancel', () => world.cancel());
window.addEventListener('contextmenu', (e) => e.preventDefault());

function fit() {
  canvas.width = Math.round(innerWidth * devicePixelRatio);
  canvas.height = Math.round(innerHeight * devicePixelRatio);
  drawn = null;
}
window.addEventListener('resize', fit);

let drawn = null, last = performance.now();
function frame(now) {
  running = !place?.asleep; // nobody can see them: wait until they are told that they can
  if (!running) return;
  requestAnimationFrame(frame);
  if (now - last < 13) return; // a fast screen: about sixty times a second is what everything is made for
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!place) return;
  world.step(dt);
  tell('mouse', world.wantsMouse);
  document.body.classList.toggle('touchable', world.wantsMouse);
  document.body.classList.toggle('holding', Boolean(world.carry));
  tell('care', world.careInfo());
  tell('roster', { out: world.pets.map((p) => p.id), things: world.items.length > 0, carrying: Boolean(world.carry) });

  const picture = world.picture(), text = JSON.stringify(picture);
  if (text !== drawn) {
    drawn = text;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    paint(ctx, picture);
  }
  if (place.mirrored && told.picture !== text) { told.picture = text; pets.picture(picture); }
  if (started && world.empty) tell('empty', asked);
}

fit();
requestAnimationFrame(frame);
pets.ready();
