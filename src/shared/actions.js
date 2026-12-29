// Every command the app understands, and the shortcuts it ships with.
//   global: works from any app      draw: works only while drawing
export const TOOLS = [
  'pen', 'highlighter', 'laser', 'arrow', 'line', 'rectangle',
  'ellipse', 'triangle', 'shape', 'text', 'step', 'emoji', 'eraser',
];

/** Tools that make sense on a still picture. */
export const EDITOR_TOOLS = ['move', ...TOOLS.filter((t) => t !== 'laser'), 'image', 'blur', 'censor'];

export const COLOR_COUNT = 8;

const A = (id, label, group, global, draw) => ({ id, label, group, global, draw });

export const ACTIONS = [
  A('toggleDraw', 'Start / stop drawing', 'Main', 'Control+Alt+D', null),
  A('exitDraw', 'Stop drawing (back to mouse)', 'Main', null, 'Escape'),
  A('mouse', 'Use the mouse, and keep the tools ready', 'Main', null, 'O'),
  A('clear', 'Clear everything', 'Main', 'Control+Alt+C', 'C'),
  A('undo', 'Undo', 'Main', 'Control+Alt+Z', 'CommandOrControl+Z'),
  A('redo', 'Redo', 'Main', null, 'CommandOrControl+Shift+Z'),
  A('toggleFade', 'Turn auto-fade on / off', 'Main', 'Control+Alt+F', 'F'),
  A('toggleHidden', 'Hide / show drawings', 'Main', 'Control+Alt+V', 'V'),

  A('shotArea', 'Screenshot an area', 'Screenshots', 'Alt+Shift+1', 'S'),
  A('shotWindow', 'Screenshot a window', 'Screenshots', 'Alt+Shift+2', null),
  A('shotScreen', 'Screenshot the whole screen', 'Screenshots', 'Alt+Shift+3', null),
  A('gifArea', 'Record an area as a GIF', 'Screenshots', 'Alt+Shift+4', null),
  A('videoArea', 'Record an area as a video', 'Screenshots', 'Alt+Shift+5', null),

  A('present', 'Present a window with drawings', 'Presenting', 'Alt+Shift+P', null),

  A('pets', 'Open / close the pet box', 'Pets', 'Alt+Shift+K', null),
  A('clearPets', 'Clear all pets', 'Pets', null, null),

  A('move', 'Select, move and change', 'Tools', null, 'D'),
  A('pen', 'Pen', 'Tools', 'Control+Alt+P', 'P'),
  A('highlighter', 'Highlighter', 'Tools', 'Control+Alt+H', 'H'),
  A('laser', 'Laser pointer', 'Tools', 'Control+Alt+Q', 'Q'),
  A('arrow', 'Arrow', 'Tools', 'Control+Alt+A', 'A'),
  A('line', 'Line', 'Tools', null, 'L'),
  A('rectangle', 'Rectangle', 'Tools', 'Control+Alt+R', 'R'),
  A('ellipse', 'Ellipse', 'Tools', 'Control+Alt+E', 'E'),
  A('triangle', 'Triangle', 'Tools', null, 'G'),
  A('shape', 'More shapes', 'Tools', null, 'J'),
  A('text', 'Text', 'Tools', null, 'T'),
  A('step', 'Numbered marker', 'Tools', null, 'N'),
  A('emoji', 'Emoji', 'Tools', null, 'M'),
  A('image', 'Add or move a picture', 'Tools', null, 'I'),
  A('eraser', 'Eraser', 'Tools', null, 'X'),

  A('blur', 'Blur an area', 'Screenshot editor only', null, 'U'),
  A('censor', 'Black out an area', 'Screenshot editor only', null, 'K'),

  A('thinner', 'Thinner', 'Size', null, '['),
  A('thicker', 'Thicker', 'Size', null, ']'),

  ...Array.from({ length: COLOR_COUNT }, (_, i) =>
    A(`color${i + 1}`, `Colour ${i + 1}`, 'Colours', null, String(i + 1))),

  A('whiteboard', 'Whiteboard', 'Boards and windows', 'Control+Alt+W', 'W'),
  A('blackboard', 'Blackboard', 'Boards and windows', 'Control+Alt+B', 'B'),
  A('toggleToolbar', 'Show / hide toolbar', 'Boards and windows', 'Control+Alt+T', null),
  A('openSettings', 'Open settings', 'Boards and windows', null, 'CommandOrControl+,'),
];

/** These do nothing outside the editor, so they get no system-wide shortcut. */
export const EDITOR_ONLY = new Set(['blur', 'censor']);

/** Following another app's window has only been built for Windows. */
export const WINDOWS_ONLY = new Set(['present']);

export const ACTION_IDS = new Set(ACTIONS.map((a) => a.id));
export const actionLabel = (id) => ACTIONS.find((a) => a.id === id)?.label ?? id;
