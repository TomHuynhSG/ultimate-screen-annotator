// Which buttons the toolbars have, in what order. No DOM in here, so it can be unit-tested.
// A layout is { sections: { name: [ids] }, hidden: [ids] }; hidden buttons keep their place.
import { COLOR_COUNT, EDITOR_TOOLS, TOOLS } from './actions.js';

const COLORS = Array.from({ length: COLOR_COUNT }, (_, i) => `color${i + 1}`);
const COLOUR_PARTS = [{ name: 'colours', kind: 'colour', items: COLORS }, { name: 'size', kind: 'size', items: ['sizes'] }];

/** Buttons can move between sections of the same kind. `always`: also there while not drawing. */
export const BARS = {
  toolbar: [
    { name: 'tools', kind: 'button', items: ['mouse', 'move', ...TOOLS.flatMap((id) => (id === 'emoji' ? [id, 'image'] : [id])), 'toggleFade', 'clear'] },
    ...COLOUR_PARTS,
    { name: 'edit', kind: 'button', items: ['undo', 'redo', 'whiteboard', 'blackboard'] },
    { name: 'shots', kind: 'button', items: ['shotArea', 'shotWindow', 'shotScreen', 'gifArea', 'videoArea', 'present'], always: true },
    { name: 'more', kind: 'button', items: ['pets', 'openSettings'], always: true },
  ],
  editor: [
    { name: 'tools', kind: 'button', items: EDITOR_TOOLS },
    ...COLOUR_PARTS,
    { name: 'edit', kind: 'button', items: ['undo', 'redo', 'clear'] },
  ],
};

/** Anything at all in, a complete layout out: every button exactly once. */
export function cleanLayout(bar, raw) {
  const kinds = new Map(BARS[bar].flatMap((s) => s.items.map((id) => [id, s.kind])));
  const used = new Set();
  const sections = {};
  for (const { name, kind } of BARS[bar]) {
    const given = Array.isArray(raw?.sections?.[name]) ? raw.sections[name] : [];
    sections[name] = given.filter((id) => kinds.get(id) === kind && !used.has(id) && used.add(id));
  }
  // The rest, such as a tool that is new in this version, goes where it is by default.
  for (const { name, items } of BARS[bar]) {
    items.forEach((id, i) => {
      if (used.has(id)) return;
      const after = items.slice(0, i).findLast((other) => sections[name].includes(other));
      sections[name].splice(after ? sections[name].indexOf(after) + 1 : i && sections[name].length, 0, id);
      used.add(id);
    });
  }
  const hidden = Array.isArray(raw?.hidden) ? [...new Set(raw.hidden)].filter((id) => kinds.has(id)) : [];
  return { sections, hidden };
}

export const shown = (layout, name) => layout.sections[name].filter((id) => !layout.hidden.includes(id));

export function hide(layout, id, hidden = true) {
  const others = layout.hidden.filter((x) => x !== id);
  return { ...layout, hidden: hidden ? [...others, id] : others };
}

/** Show a button in a section, in front of another one or at the end. */
export function place(layout, id, name, before = null) {
  const sections = Object.fromEntries(Object.entries(layout.sections).map(([n, ids]) => [n, ids.filter((x) => x !== id)]));
  const at = before ? sections[name].indexOf(before) : -1;
  sections[name].splice(at < 0 ? sections[name].length : at, 0, id);
  return hide({ ...layout, sections }, id, false);
}
