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
];

export const TREATS = [
  { id: 'cookie', label: 'Cookie' },
  { id: 'fish', label: 'Fish' },
  { id: 'carrot', label: 'Carrot' },
  { id: 'berry', label: 'Strawberry' },
  { id: 'chili', label: 'Hot chili', hint: 'careful, it is hot' },
  { id: 'gum', label: 'Bubble gum', hint: 'blows them off their feet' },
];

/** Things to play with. A click on one that is on the screen uses it. */
export const TOY_LIST = [
  { id: 'ball', label: 'Ball', hint: 'throw it' },
  { id: 'firework', label: 'Firework', hint: 'goes up by itself, or when you click it' },
  { id: 'balloon', label: 'Balloon', hint: 'bat it with the mouse, click it to pop' },
  { id: 'wand', label: 'Bubbles', hint: 'pop them with the mouse' },
  { id: 'radio', label: 'Radio', hint: 'everyone dances; click it to turn it off' },
  { id: 'gift', label: 'Present', hint: 'click it to open' },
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
];

export const petById = (id) => PETS.find((p) => p.id === id);
export const isTreat = (id) => TREATS.some((t) => t.id === id);

export const isToy = (id) => TOY_LIST.some((t) => t.id === id);
export const isParty = (id) => PARTY_LIST.some((p) => p.id === id);

/** What can be dragged onto the screen: a pet, a treat or a toy. */
export const isPrize = (what) => isToy(what) || isTreat(what) || (/^pet:/.test(what) && Boolean(petById(what.slice(4))));
