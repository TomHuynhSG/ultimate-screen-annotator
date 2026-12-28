// Shortcuts are stored as Electron accelerator strings ("Control+Alt+D").
const MODIFIERS = ['Command', 'Control', 'Alt', 'Shift', 'Super'];

const CODE_NAMES = {
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';',
  Quote: "'", Backquote: '`', Backslash: '\\', Comma: ',', Period: '.', Slash: '/',
  Space: 'Space', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert',
  Enter: 'Return', NumpadEnter: 'Return', Escape: 'Escape',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
  NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult',
  NumpadDivide: 'numdiv', NumpadDecimal: 'numdec',
};
const NAMED_KEYS = new Set(Object.values(CODE_NAMES));
const KEY_NAMES = { ' ': 'Space', Enter: 'Return', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' };

function keyName(e) {
  const code = e.code || '';
  // On-screen keyboards and pen-tablet buttons may not say which physical key it was.
  if (!code) return KEY_NAMES[e.key] ?? e.key;
  if (/^Key[A-Z]$/.test(code)) {
    // Prefer the printed letter so non-QWERTY layouts work; Option on macOS
    // turns letters into symbols, so fall back to the physical key there.
    return /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : code.slice(3);
  }
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return `num${code.slice(6)}`;
  if (/^F([1-9]|1\d|2[0-4])$/.test(code)) return code;
  return CODE_NAMES[code] ?? null;
}

/** Accelerator for a keydown event, or null while only modifiers are held. */
export function comboFromEvent(e, isMac) {
  const key = keyName(e);
  if (!key) return null;
  const mods = [];
  if (e.metaKey) mods.push(isMac ? 'Command' : 'Super');
  if (e.ctrlKey) mods.push('Control');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  return normalizeCombo([...mods, key].join('+'), isMac);
}

/** Canonical form, or null if it is not a usable shortcut. */
export function normalizeCombo(combo, isMac) {
  if (typeof combo !== 'string' || !combo) return null;
  const parts = combo.split('+');
  let key = parts.pop();
  const mods = new Set(parts.map((m) =>
    m === 'CommandOrControl' ? (isMac ? 'Command' : 'Control') : m));
  if ([...mods].some((m) => !MODIFIERS.includes(m))) return null;
  if (/^[a-z]$/.test(key)) key = key.toUpperCase();
  const valid = /^[A-Z0-9]$/.test(key) || /^num\d$/.test(key)
    || /^F([1-9]|1\d|2[0-4])$/.test(key) || NAMED_KEYS.has(key);
  if (!valid) return null;
  return [...MODIFIERS.filter((m) => mods.has(m)), key].join('+');
}

/** A system-wide shortcut must not swallow a key people type with. */
export function isSafeGlobal(combo) {
  const parts = combo.split('+');
  const key = parts.pop();
  return /^F\d+$/.test(key) || parts.some((m) => m !== 'Shift');
}

const MAC_SYMBOLS = { Command: '⌘', Control: '⌃', Alt: '⌥', Shift: '⇧' };
const WIN_NAMES = { Control: 'Ctrl', Super: 'Win' };
const KEY_LABELS = {
  Escape: 'Esc', Return: 'Enter', Up: '↑', Down: '↓', Left: '←', Right: '→',
  PageUp: 'PgUp', PageDown: 'PgDn', Delete: 'Del',
  numadd: 'Num +', numsub: 'Num -', nummult: 'Num *', numdiv: 'Num /', numdec: 'Num .',
};

/** Key labels to show, e.g. ["Ctrl", "Alt", "D"]. */
export function comboLabels(combo, isMac) {
  if (!combo) return [];
  return combo.split('+').map((p) =>
    (isMac ? MAC_SYMBOLS[p] : WIN_NAMES[p]) ?? KEY_LABELS[p] ?? p.replace(/^num(\d)$/, 'Num $1'));
}

export const comboText = (combo, isMac) => comboLabels(combo, isMac).join(isMac ? '' : '+');
