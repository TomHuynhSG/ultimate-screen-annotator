const svg = (body) => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ONE = '<path d="M8.500 8l1.800-1.200V13.400"/>', DARK_ONE = '<path d="M8.500 8l1.800-1.200V13.400" stroke="var(--inside, #1c2124)" stroke-width="2"/>';
const CIRCLE = 'circle cx="10" cy="10" r="7"', SQUARE = 'rect x="3.200" y="3.200" width="13.600" height="13.600" rx="2.800"';

/** The marker button shows which look is chosen. */
export const STEP_ICONS = {
  filled: svg(`<${CIRCLE} fill="currentColor"/>${DARK_ONE}`),
  outline: svg(`<${CIRCLE}/>${ONE}`),
  ring: svg(`<${CIRCLE} stroke-dasharray="2.500 2.700"/>${ONE}`),
  square: svg(`<${SQUARE} fill="currentColor"/>${DARK_ONE}`),
  squareOutline: svg(`<${SQUARE}/>${ONE}`),
  plain: svg('<path d="M7.500 6.500L10.500 4.300V16M7.500 16h6"/>'),
};

/** So does the arrow button. */
export const ARROW_ICONS = {
  open: svg('<path d="M4 16L16 4M9 4h7v7"/>'),
  solid: svg('<path d="M4 16l7.500-7.500"/><path d="M16.500 3.500l-2.600 8.200-5.600-5.600z" fill="currentColor"/>'),
  tapered: svg('<path d="M3.500 16.500l5.600-8.200-1.500-1.500 8.900-3.300-3.300 8.900-1.500-1.500z" fill="currentColor" stroke-width="1"/>'),
  double: svg('<path d="M4 16L16 4M10 4h6v6M4 10v6h6"/>'),
  dot: svg('<path d="M5 15l6.500-6.500"/><path d="M16.500 3.500l-2.600 8.200-5.600-5.600z" fill="currentColor"/><circle cx="5" cy="15" r="1.800" fill="currentColor"/>'),
  dashed: svg('<path d="M4 16l1.500-1.500M8.800 11.200l1.700-1.700M13 7l3-3M9 4h7v7"/>'),
};

export const ICONS = {
  stop: svg('<path d="M5.500 5.500l9 9M14.500 5.500l-9 9"/>'),
  mouse: svg('<path d="M5 3l10.500 6.200-4.700 1.300-2.300 4.500z"/>'),
  move: svg('<path d="M3 6V4a1 1 0 011-1h2M9 3h2.500M14.500 3H16a1 1 0 011 1v2M3 9v2.500M3 14.500V16a1 1 0 001 1h2"/><path d="M8.500 8.500l9 3.300-3.900 1.800-1.800 3.900z"/>'), // select
  pen: svg('<path d="M4 16l.8-3.500L13.500 3.800l2.700 2.700-8.700 8.700z"/><path d="M11.700 5.600l2.700 2.700"/>'),
  highlighter: svg('<path d="M7 11.500l6.500-7.500 3 2.600-6.600 7.400z"/><path d="M7 11.500l-1.500 3 1.200 1 3.200-1.500"/><path d="M3 17.500h14" stroke-width="2.200" opacity=".55"/>'),
  laser: svg('<circle cx="10" cy="10" r="2.400" fill="currentColor"/><path d="M10 3v2M10 15v2M3 10h2M15 10h2M5 5l1.400 1.400M13.600 13.600L15 15M15 5l-1.400 1.400M6.400 13.600L5 15"/>'),
  arrow: ARROW_ICONS.open,
  line: svg('<path d="M4 16L16 4"/>'),
  rectangle: svg('<rect x="3" y="5" width="14" height="10" rx="1"/>'),
  ellipse: svg('<ellipse cx="10" cy="10" rx="7" ry="5.500"/>'),
  triangle: svg('<path d="M10 4l7 12H3z"/>'),
  shape: svg('<path d="M6.500 3l3.500 6H3z"/><circle cx="14" cy="6" r="3"/><rect x="3.500" y="11.500" width="5.500" height="5.500" rx=".8"/><path d="M14 17.200c-2-1.500-3-2.600-3-3.900a1.600 1.600 0 013-.8 1.600 1.600 0 013 .8c0 1.300-1 2.400-3 3.900z"/>'),
  text: svg('<path d="M4.500 6V4h11v2M10 4v12M7.800 16h4.400"/>'),
  step: svg('<circle cx="10" cy="10" r="7"/><path d="M8.500 8l1.800-1.200V13.400"/>'),
  eraser: svg('<path d="M8 16l-4.300-4.300 8-8 5 5L9.400 16z"/><path d="M7.700 7.700l5 5M8 16h8.500"/>'),
  emoji: svg('<circle cx="10" cy="10" r="7"/><path d="M7 12a3.600 3.600 0 006 0"/><path d="M7.800 8h.01M12.200 8h.01" stroke-width="2.200"/>'),
  image: svg('<rect x="3" y="4" width="14" height="12" rx="1.500"/><circle cx="7.200" cy="8" r="1.300"/><path d="M3.500 14.500l4-3.500 2.500 2 3.200-3.500 3.500 3.500"/>'),
  blur: svg('<path d="M10 3c3 3.600 4.800 6 4.800 8.500a4.800 4.800 0 01-9.600 0C5.200 9 7 6.600 10 3z"/><path d="M8 12.500a2 2 0 002 1.800"/>'),
  censor: svg('<rect x="3" y="7" width="14" height="6.500" rx="1" fill="currentColor"/><path d="M4 3.800h9M7 16.500h9" opacity=".6"/>'),
  undo: svg('<path d="M7 4L3.500 7.500 7 11"/><path d="M3.500 7.500H12a4.200 4.200 0 010 8.400H8"/>'),
  redo: svg('<path d="M13 4l3.500 3.500L13 11"/><path d="M16.500 7.500H8a4.200 4.200 0 000 8.400h4"/>'),
  clear: svg('<path d="M4 6h12M8 6V4h4v2M5.500 6l.8 10h7.400l.8-10M8.700 9v4.500M11.300 9v4.500"/>'),
  blackboard: svg('<rect x="3" y="4" width="14" height="9.500" rx="1"/><path d="M7 17l1.500-3.500M13 17l-1.500-3.500"/>'),
  whiteboard: svg('<rect x="3" y="4" width="14" height="9.500" rx="1" fill="currentColor"/><path d="M7 17l1.500-3.500M13 17l-1.500-3.500"/>'),
  present: svg('<rect x="2.500" y="3.500" width="10" height="8" rx="1.500"/><path d="M15.500 7.500H16a1.500 1.500 0 011.500 1.500v6a1.500 1.500 0 01-1.500 1.500H9A1.500 1.500 0 017.500 15v-.500"/><path d="M5.500 9l3.700-3M6.800 5.700h2.500v2.300"/>'),
  shotArea: svg('<path d="M3 7V4a1 1 0 011-1h3M13 3h3a1 1 0 011 1v3M17 13v3a1 1 0 01-1 1h-3M7 17H4a1 1 0 01-1-1v-3"/><path d="M10 7.500v5M7.500 10h5"/>'),
  shotWindow: svg('<rect x="3" y="4" width="14" height="12" rx="1.500"/><path d="M3 7.500h14M5.500 5.800h.01M7.500 5.800h.01"/>'),
  shotScreen: svg('<rect x="2.500" y="4" width="15" height="10" rx="1"/><path d="M7 17h6M10 14v3"/>'),
  gifArea: svg('<path d="M3 7V4a1 1 0 011-1h3M13 3h3a1 1 0 011 1v3M17 13v3a1 1 0 01-1 1h-3M7 17H4a1 1 0 01-1-1v-3"/><circle cx="10" cy="10" r="3" fill="currentColor"/>'),
  videoArea: svg('<rect x="2.500" y="5" width="10.500" height="10" rx="1.500"/><path d="M13 9l4.500-2.500v7L13 11z" fill="currentColor"/>'),
  sound: svg('<path d="M3 8v4h2.500L9.500 15.500v-11L5.500 8z" fill="currentColor"/><path d="M12.500 7.500a3.500 3.500 0 010 5M14.700 5.300a6.600 6.600 0 010 9.400"/>'),
  muted: svg('<path d="M3 8v4h2.500L9.500 15.500v-11L5.500 8z" fill="currentColor"/><path d="M12.500 8l4 4M16.500 8l-4 4"/>'),
  microphone: svg('<rect x="7.500" y="2.500" width="5" height="9" rx="2.500" fill="currentColor"/><path d="M4.500 9.500a5.500 5.500 0 0011 0M10 15v2.500M7 17.500h6"/>'),
  microphoneOff: svg('<rect x="7.500" y="2.500" width="5" height="9" rx="2.500"/><path d="M4.500 9.500a5.500 5.500 0 0011 0M10 15v2.500M7 17.500h6M3 3l14 14"/>'),
  fade: svg('<circle cx="10" cy="10.500" r="6.500"/><path d="M10 7v3.500l2.300 1.500M8 2.500h4"/>'),
  settings: svg('<path d="M3 6h7M14 6h3M3 14h3M10 14h7"/><circle cx="12" cy="6" r="2"/><circle cx="8" cy="14" r="2"/>'),
  pets: svg('<path d="M10 9.500c-2.300 0-4.500 2.400-4.500 4.500 0 1.500 1 2.300 2.300 2.300.9 0 1.400-.5 2.200-.5s1.300.5 2.200.5c1.300 0 2.300-.8 2.300-2.300 0-2.100-2.200-4.500-4.500-4.500z" fill="currentColor"/><path d="M3.700 9.300v.4M7.600 5.300v.5M12.400 5.300v.5M16.300 9.300v.4" stroke-width="3"/>'),
  home: svg('<path d="M3 10l7-6 7 6"/><path d="M5 8.500V16h10V8.500M8.500 16v-4h3v4"/>'),
  'align-left': svg('<path d="M3 5h14M3 10h8M3 15h11"/>'),
  'align-center': svg('<path d="M3 5h14M6 10h8M4.500 15h11"/>'),
  'align-right': svg('<path d="M3 5h14M9 10h8M6 15h11"/>'),
  'fill-none': svg('<rect x="4" y="4" width="12" height="12" rx="2"/>'),
  'fill-tint': svg('<rect x="4" y="4" width="12" height="12" rx="2" fill="currentColor" fill-opacity=".35"/>'),
  'fill-solid': svg('<rect x="4" y="4" width="12" height="12" rx="2" fill="currentColor"/>'),
  dash: svg('<path d="M2.500 10h3M8.500 10h3M14.500 10h3" stroke-width="2.200"/>'),
  duplicate: svg('<rect x="7" y="7" width="10" height="10" rx="1.500"/><path d="M4.500 13H4a1 1 0 01-1-1V4a1 1 0 011-1h8a1 1 0 011 1v.500"/>'),
  turn: svg('<path d="M15.500 11a5.500 5.500 0 11-1.700-5"/><path d="M14.500 2.500v4h-4"/>'),
  expand: svg('<path d="M11.500 4H16v4.500M16 4l-5 5M8.500 16H4v-4.500M4 16l5-5"/>'),
  minus: svg('<path d="M5 10h10"/>'),
  plus: svg('<path d="M5 10h10M10 5v10"/>'),
};
