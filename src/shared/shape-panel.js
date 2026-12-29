// The library of shapes, to choose from or drag out of. See list-panel.js.
import { SHAPES, searchShapes, shapeIcon, shapeOf } from './shapes.js';
import { createListPanel } from './list-panel.js';

/** current(), choose(id), closed() and drag(id, e, state): as in list-panel.js. */
export const createShapePanel = (options) => createListPanel({
  name: 'shape',
  columns: 7,
  placeholder: 'Search shapes, such as heart, database or resistor',
  nothing: 'No shape found. Try another word.',
  load: () => ({ groups: SHAPES, find: searchShapes, id: (s) => s.id, label: (s) => s.name, face: shapeIcon, tab: (group) => shapeIcon(shapeOf(group.face)) }),
  ...options,
});
