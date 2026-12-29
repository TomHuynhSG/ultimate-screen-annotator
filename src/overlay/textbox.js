// Text: typing it in a box on top of the canvases, and breaking it into lines.
import { snapshot } from './scene.js';
import { LINE_HEIGHT, setFont } from './draw.js';
import { fontOf } from '../shared/text.js';

const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/**
 * live, editor: the upper canvas, and the textarea next to it
 * view():       { scale, origin } of the canvases, as in surface.js
 * scene():      the page being drawn on
 * add(o):       put new text on the page
 * changed():    other text on the page has changed
 * onTyping():   what is being typed has another size
 * style(what):  switch 'bold', 'italic' or 'underline'
 */
export function createTextBox({ live, editor, view, scene, add, changed, onTyping, style }) {
  const ctx = new OffscreenCanvas(1, 1).getContext('2d');
  let draft = null;    // the text being typed, as a drawing
  let original = null; // the drawing on the page that it will replace

  // Lines break where the browser breaks them in the textarea, so nothing moves when typing ends.
  const ruler = document.createElement('div');
  ruler.className = 'text-ruler';
  ruler.setAttribute('aria-hidden', 'true');
  editor.after(ruler);

  const css = (o) => {
    const { scale } = view();
    return {
      font: `${o.italic ? 'italic ' : ''}${o.bold ? 600 : 400} ${o.size / scale}px/${LINE_HEIGHT} ${fontOf(o.font).family}`,
      whiteSpace: o.wrap ? 'pre-wrap' : 'pre',
    };
  };

  function wrapped(o) {
    Object.assign(ruler.style, css(o), { width: `${o.wrap / view().scale}px` });
    const range = document.createRange(), lines = [], step = (o.size / view().scale) * LINE_HEIGHT;
    for (const paragraph of o.text.split('\n')) {
      ruler.textContent = paragraph;
      let from = 0, top = null;
      if (paragraph && ruler.offsetHeight > step * 1.5) { // else it fits on one line
        for (const { index, segment } of letters.segment(paragraph)) {
          range.setStart(ruler.firstChild, index);
          range.setEnd(ruler.firstChild, index + segment.length);
          const rect = [...range.getClientRects()].at(-1);
          if (!rect) continue;
          if (top !== null && rect.top > top + step / 2) { lines.push(paragraph.slice(from, index)); from = index; }
          top = rect.top;
        }
      }
      lines.push(paragraph.slice(from));
    }
    ruler.textContent = '';
    return lines.map((line) => line.trimEnd());
  }

  /** Work out the lines and the size of some text, after any change to it. */
  function measure(o) {
    o.lines = o.wrap ? wrapped(o) : o.text.split('\n');
    setFont(ctx, o);
    o.w = o.wrap || Math.max(...o.lines.map((line) => ctx.measureText(line).width));
    o.h = o.lines.length * o.size * LINE_HEIGHT;
  }

  /** Where the box is, in CSS pixels. Without a fixed width there is some room for the next letter. */
  function box() {
    const { scale, origin } = view(), { a, w, h, size, wrap, align } = draft;
    const width = wrap || Math.max(w, size) + size;
    const before = wrap ? 0 : { left: 0, center: (width - w) / 2, right: width - w }[align];
    return { left: (a.x - before - origin.x) / scale, top: (a.y - origin.y) / scale, width: width / scale, height: h / scale };
  }

  function place() {
    if (!draft) return;
    const { left, top, width, height } = box();
    Object.assign(editor.style, css(draft), {
      color: draft.color,
      textAlign: draft.align,
      textDecorationLine: [draft.underline && 'underline', draft.strike && 'line-through'].filter(Boolean).join(' ') || 'none',
      left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`,
    });
  }

  function show() {
    editor.value = draft.text;
    editor.hidden = false;
    place();
    editor.focus();
    editor.setSelectionRange(editor.value.length, editor.value.length);
    onTyping();
  }

  /** Begin new text; `look` is all of it but the words. */
  function open(look) {
    draft = { type: 'text', wrap: 0, ...look, text: '' };
    original = null;
    measure(draft);
    show();
  }

  /** Go on typing in text that is on the page. */
  function edit(o) {
    draft = { type: 'text', ...snapshot(o) };
    original = o;
    show();
  }

  function drop() {
    draft = original = null;
    editor.hidden = true;
  }

  /** Typing is over: keep what there is. */
  function commit() {
    if (!draft) return;
    const o = draft, old = original, text = o.text.replace(/\s+$/, '');
    if (text !== o.text) { o.text = text; measure(o); }
    drop();
    if (!old) { if (text) add(o); else onTyping(); return; }
    const before = snapshot(old);
    if (!text) { scene().beginErase(); scene().erase([old]); } else {
      Object.assign(old, o);
      if (JSON.stringify(snapshot(old)) === JSON.stringify(before)) { onTyping(); return; }
      scene().change([old], [before]);
    }
    changed();
  }

  editor.addEventListener('input', () => {
    if (!draft) return;
    draft.text = editor.value;
    measure(draft);
    place();
    onTyping();
  });
  editor.addEventListener('scroll', () => { editor.scrollTop = editor.scrollLeft = 0; }); // to show all of a tall caret
  const STYLES = { b: 'bold', i: 'italic', u: 'underline' };
  editor.addEventListener('keydown', (e) => {
    e.stopPropagation(); // typing must never trigger shortcuts
    if (e.isComposing) return;
    const wanted = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && STYLES[e.key.toLowerCase()];
    if (wanted) { e.preventDefault(); style(wanted); return; }
    if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
      e.preventDefault();
      commit();
    }
  });

  return {
    open, edit, commit, drop, measure, place, box,
    get draft() { return draft; },
    get original() { return original; },
  };
}
