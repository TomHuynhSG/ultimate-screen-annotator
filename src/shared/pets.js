// Who lives in the pet box, and what can be given to them.

/**
 * `likes` makes a pet choose something more often; `drain` is how quickly each need runs down.
 * `gait` is how it gets around.
 */
export const PETS = [
  {
    id: 'cat', name: 'Mochi', gait: 'walk', favourite: 'fish', climbs: true,
    drain: { food: 1, energy: 1.3, fun: 1, company: 0.7 },
    likes: { groom: 1.6, nap: 1.3, butterfly: 1.5, climb: 1.6, loaf: 1.5, dig: 0.4 },
  },
  {
    id: 'dog', name: 'Biscuit', gait: 'walk', favourite: 'cookie', climbs: false,
    drain: { food: 1.2, energy: 0.9, fun: 1.3, company: 1.3 },
    likes: { zoomies: 1.5, chaseTail: 1.6, dig: 1.6, visit: 1.4, tag: 1.3, groom: 0.5 },
  },
  {
    id: 'bunny', name: 'Clover', gait: 'hop', favourite: 'carrot', climbs: false,
    drain: { food: 1.3, energy: 1, fun: 1, company: 1 },
    likes: { garden: 1.8, dance: 1.4, zoomies: 1.2, study: 1.2, groom: 1.2 },
  },
  {
    id: 'penguin', name: 'Pip', gait: 'waddle', favourite: 'fish', climbs: false,
    drain: { food: 1, energy: 0.9, fun: 1.1, company: 1.2 },
    likes: { slide: 2, study: 1.7, dance: 1.4, wave: 1.4, chaseTail: 0.4 },
  },
  // Creatures of our own making, each with something only it can do.
  {
    id: 'dragon', name: 'Ziggy', gait: 'walk', favourite: 'cookie', climbs: true,
    drain: { food: 1.3, energy: 1, fun: 1.2, company: 0.9 },
    likes: { fly: 1.6, fire: 1.5, dig: 1.5, zoomies: 1.3, wave: 0.7 },
  },
  {
    id: 'fox', name: 'Nova', gait: 'walk', favourite: 'berry', climbs: false,
    drain: { food: 0.9, energy: 1, fun: 1.2, company: 1 },
    likes: { teleport: 1.6, stargaze: 2.5, butterfly: 1.4, chaseTail: 1.3 },
  },
  {
    id: 'axolotl', name: 'Lulu', gait: 'waddle', favourite: 'fish', climbs: false,
    drain: { food: 1, energy: 0.8, fun: 0.9, company: 1.3 },
    likes: { bubbles: 3, wave: 1.5, sing: 1.4, loaf: 1.4, greet: 1.3 },
  },
  {
    id: 'lamb', name: 'Nimbus', gait: 'hop', favourite: 'carrot', climbs: false,
    drain: { food: 1.1, energy: 1.3, fun: 0.9, company: 1.1 },
    likes: { rain: 1.7, nap: 1.5, snuggle: 1.5, garden: 1.5, handstand: 0.5 },
  },
  // And no animals at all.
  {
    id: 'slime', name: 'Soda', gait: 'hop', favourite: 'berry', climbs: true,
    drain: { food: 1.5, energy: 0.7, fun: 1.1, company: 1.1 },
    likes: { split: 1.6, disguise: 1.8, loaf: 1.5, bubbles: 1.6, groom: 0, chaseTail: 0, dig: 0.4 },
  },
  {
    id: 'ghost', name: 'Yume', gait: 'float', favourite: 'cookie', climbs: false,
    drain: { food: 0.6, energy: 0.6, fun: 1.2, company: 1.5 },
    likes: { haunt: 1.8, stargaze: 2.2, sing: 1.5, wander: 1.3, dig: 0, garden: 0.6, handstand: 0.5, chaseTail: 0 },
  },
  {
    id: 'robot', name: 'Pico', gait: 'march', favourite: 'chili', climbs: false,
    drain: { food: 0.8, energy: 1.4, fun: 1, company: 0.9 },
    likes: { rocket: 1.8, study: 2, dance: 1.6, look: 1.3, groom: 0.3, chaseTail: 0, sneeze: 0.4 },
  },
  {
    id: 'ninja', name: 'Kuro', gait: 'dash', favourite: 'fish', climbs: true,
    drain: { food: 1.2, energy: 1.1, fun: 1.3, company: 0.8 },
    likes: { clones: 1.8, climb: 1.8, zoomies: 1.4, handstand: 1.8, chaseTail: 0, loaf: 0.6 },
  },
  // From Australia: three that live there, and a gentleman of leisure.
  {
    id: 'kangaroo', name: 'Tilly', gait: 'hop', favourite: 'carrot', climbs: false,
    drain: { food: 1.2, energy: 1, fun: 1.3, company: 1.1 },
    likes: { bound: 1.8, zoomies: 1.5, race: 1.6, leapfrog: 1.6, groom: 0.6, chaseTail: 0.3 },
  },
  {
    id: 'koala', name: 'Banjo', gait: 'waddle', favourite: 'cookie', climbs: true,
    drain: { food: 1, energy: 1.8, fun: 0.7, company: 1.4 },
    likes: { gumtree: 1.8, nap: 2, loaf: 1.8, snuggle: 1.8, climb: 1.4, zoomies: 0.3, handstand: 0.3 },
  },
  {
    id: 'spider', name: 'Ruby', gait: 'walk', favourite: 'berry', climbs: true,
    drain: { food: 0.8, energy: 0.9, fun: 1.1, company: 1.4 },
    likes: { web: 1.8, climb: 2, dance: 1.6, garden: 1.3, wave: 1.6, chaseTail: 0, dig: 0.5 },
  },
  {
    id: 'book', name: 'Sir Stache', gait: 'march', favourite: 'cookie', climbs: false,
    drain: { food: 0.7, energy: 1, fun: 0.9, company: 1.2 },
    likes: { tea: 1.8, stroll: 1.8, study: 1.6, stargaze: 1.5, wave: 1.5, groom: 1.3, zoomies: 0.2, chaseTail: 0, dig: 0, handstand: 0.2 },
  },
];

export const TREATS = [
  { id: 'cookie', label: 'Cookie' },
  { id: 'fish', label: 'Fish' },
  { id: 'carrot', label: 'Carrot' },
  { id: 'berry', label: 'Strawberry' },
  { id: 'chili', label: 'Hot chili', hint: 'careful, it is hot' },
  { id: 'gum', label: 'Bubble gum', hint: 'blows them off their feet' },
  { id: 'icecream', label: 'Ice cream', hint: 'very, very cold' },
  { id: 'candy', label: 'Star candy', hint: 'gives them power' },
  { id: 'popcorn', label: 'Popcorn', hint: 'goes on popping inside' },
  { id: 'lemon', label: 'Lemon', hint: 'very, very sour' },
  { id: 'fizz', label: 'Fizzy drink', hint: 'too many bubbles' },
  { id: 'bigcake', label: 'Giant cake', hint: 'makes a pet enormous' },
  { id: 'tinytea', label: 'Tiny tea', hint: 'makes a pet very small' },
  { id: 'jelly', label: 'Bouncy jelly', hint: 'turns them into rubber' },
];

/** Things to play with. A click on one that is on the screen uses it. */
export const TOY_LIST = [
  { id: 'ball', label: 'Ball', hint: 'throw it' },
  { id: 'firework', label: 'Firework', hint: 'goes up by itself, or when you click it' },
  { id: 'balloon', label: 'Balloon', hint: 'bat it with the mouse, click it to pop' },
  { id: 'wand', label: 'Bubbles', hint: 'pop them with the mouse' },
  { id: 'radio', label: 'Radio', hint: 'everyone dances; click it to turn it off' },
  { id: 'gift', label: 'Present', hint: 'click it to open' },
  { id: 'sun', label: 'Sun', hint: 'click it for the moon' },
  { id: 'raincloud', label: 'Rain cloud', hint: 'click it for thunder; with the sun it makes a rainbow' },
  { id: 'butterfly', art: 'butterfly1', label: 'Butterfly', hint: 'follows your mouse; click it for another one' },
  { id: 'trampoline', label: 'Trampoline', hint: 'drop a pet on it' },
  { id: 'ufo', art: 'ufo1', label: 'Flying saucer', hint: 'beams them up; click it for the next one' },
  { id: 'portal', art: 'hole1', label: 'Magic holes', hint: 'in here, out there; click it for an endless fall' },
  { id: 'cannon', label: 'Pet cannon', hint: 'click it to fire' },
  { id: 'pinata', label: 'Piñata', hint: 'full of treats; click it to hit it' },
  { id: 'disco', art: 'disco1', label: 'Disco ball', hint: 'click it to turn gravity off' },
  { id: 'snowcloud', label: 'Snow cloud', hint: 'click it for an avalanche of snowballs' },
  { id: 'skateboard', label: 'Skateboard', hint: 'click it for a big jump' },
  { id: 'magichat', label: 'Magic hat', hint: 'swaps their bodies, and more; click it for a spell' },
  { id: 'duck', art: 'duck1', label: 'Wind-up duck', hint: 'everyone follows it; click it for an egg' },
  { id: 'bigball', label: 'Giant ball', hint: 'rolls right over them; click it to kick it' },
];

/** What several pets can do together, and how many it takes. */
export const PARTY_LIST = [
  { id: 'band', label: 'Band', icon: 'guitar', min: 3 },
  { id: 'tower', label: 'Pet tower', icon: 'star', min: 3 },
  { id: 'conga', label: 'Conga line', icon: 'note', min: 3 },
  { id: 'hide', label: 'Hide & seek', icon: 'ask', min: 3 },
  { id: 'school', label: 'School', icon: 'book', min: 3 },
  { id: 'campfire', label: 'Campfire', icon: 'fire1', min: 3 },
  { id: 'race', label: 'Race', icon: 'crown', min: 2 },
  { id: 'rope', label: 'Jump rope', icon: 'heart', min: 3 },
  { id: 'volley', label: 'Keep it up', icon: 'ball', min: 2 },
  { id: 'statues', label: 'Statues', icon: 'alert', min: 3 },
  { id: 'ola', label: 'The wave', icon: 'hand', min: 3 },
  { id: 'gala', label: 'Fireworks', icon: 'spark', min: 2 },
  { id: 'sleepover', label: 'Sleepover', icon: 'moon', min: 3 },
  { id: 'bigtug', label: 'Tug of war', icon: 'knot', min: 2 },
  { id: 'chairs', label: 'Chairs', icon: 'chair', min: 3 },
  { id: 'train', label: 'Train', icon: 'loco', min: 3 },
  { id: 'giant', label: 'Giant!', icon: 'house2', min: 3 },
  { id: 'talent', label: 'Talent show', icon: 'card10', min: 3 },
  { id: 'pillow', label: 'Pillow fight', icon: 'pillow', min: 2 },
  { id: 'space', label: 'Space trip', icon: 'rocket', min: 2 },
  { id: 'domino', label: 'Dominoes', icon: 'tile', min: 3 },
  // Big ones, built or done part by part. They take about three and a half minutes.
  { id: 'starship', label: 'Spaceship', icon: 'starship', min: 3, long: true },
  { id: 'pyramid', label: 'Pyramid', icon: 'pyramid', min: 3, long: true },
  { id: 'seasons', label: 'Four seasons', icon: 'seasons', min: 3, long: true },
  { id: 'voyage', label: 'Sea voyage', icon: 'galleon', min: 3, long: true },
  { id: 'portrait', label: 'Portrait', icon: 'easel', min: 3, long: true },
  { id: 'machine', label: 'Machine', icon: 'gadget', min: 3, long: true },
  { id: 'mecha', label: 'Giant robot', icon: 'mecha', min: 3, long: true },
  { id: 'mansion', label: 'Mansion', icon: 'mansion', min: 3, long: true },
  { id: 'timemachine', label: 'Time machine', icon: 'timemachine', min: 3, long: true },
  { id: 'sabers', label: 'Light vs dark', icon: 'sabers', min: 3, long: true },
  { id: 'quest', label: 'Hero quest', icon: 'quest', min: 3, long: true },
  { id: 'coaster', label: 'Roller coaster', icon: 'coaster', min: 3, long: true },
];

export const petById = (id) => PETS.find((p) => p.id === id);
export const isTreat = (id) => TREATS.some((t) => t.id === id);

export const isToy = (id) => TOY_LIST.some((t) => t.id === id);
export const isParty = (id) => PARTY_LIST.some((p) => p.id === id);

/** What can be dragged onto the screen: a pet, a treat or a toy. */
export const isPrize = (what) => isToy(what) || isTreat(what) || (/^pet:/.test(what) && Boolean(petById(what.slice(4))));
