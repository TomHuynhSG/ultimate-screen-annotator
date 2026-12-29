// The library of shapes beside the toolbar, while drawing on the screen. See main/list-window.js.
import { createShapePanel } from '../shared/shape-panel.js';

const { shapes } = window.annotator;
let shape = null;
const panel = createShapePanel({
  current: () => shape,
  choose: shapes.choose,
  closed: shapes.close,
  drag: (id, e, state) => shapes.drag({ shape: id, x: e.screenX, y: e.screenY, state }),
});
shapes.onOpen((current) => { shape = current; panel.open(); });
window.addEventListener('contextmenu', (e) => e.preventDefault());
shapes.ready();
