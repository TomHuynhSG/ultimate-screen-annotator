// How text can look: the fonts and sizes on offer. No DOM in here, so it can be unit-tested.

export const SYSTEM_FONT = '"Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';

/** Fonts that both Windows and macOS have. */
export const FONTS = [
  { id: 'system', label: 'Standard', family: SYSTEM_FONT },
  { id: 'arial', label: 'Arial', family: 'Arial, Helvetica, sans-serif' },
  { id: 'verdana', label: 'Verdana', family: 'Verdana, Geneva, sans-serif' },
  { id: 'trebuchet', label: 'Trebuchet', family: '"Trebuchet MS", sans-serif' },
  { id: 'georgia', label: 'Georgia', family: 'Georgia, serif' },
  { id: 'times', label: 'Times', family: '"Times New Roman", Times, serif' },
  { id: 'courier', label: 'Courier', family: '"Courier New", Courier, monospace' },
  { id: 'comic', label: 'Comic Sans', family: '"Comic Sans MS", "Comic Sans", cursive' },
  { id: 'hand', label: 'Handwriting', family: '"Segoe Print", "Bradley Hand", cursive' },
];
export const fontOf = (id) => FONTS.find((f) => f.id === id) ?? FONTS[0];

/** Font sizes in CSS pixels. */
export const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 80, 96, 128];
export const ALIGNS = ['left', 'center', 'right'];

/** Text as big as goes with a line of this thickness: for as long as no size was chosen. */
export const textSize = (width) => Math.round(16 + width * 2.5);

/** The next size on the list, up (1) or down (-1). */
export function nextSize(size, way) {
  return (way > 0 ? FONT_SIZES.find((s) => s > size) : FONT_SIZES.findLast((s) => s < size)) ?? size;
}

/** `size` is null while it follows the thickness of the pen. */
export const DEFAULT_TEXT = { font: 'system', size: null, bold: true, italic: false, underline: false, strike: false, align: 'left' };

export function cleanText(raw) {
  const s = raw && typeof raw === 'object' ? raw : {}, d = DEFAULT_TEXT;
  const flag = (key) => (typeof s[key] === 'boolean' ? s[key] : d[key]);
  return {
    font: FONTS.some((f) => f.id === s.font) ? s.font : d.font,
    size: Number.isFinite(s.size) ? Math.min(300, Math.max(8, Math.round(s.size))) : null,
    bold: flag('bold'), italic: flag('italic'), underline: flag('underline'), strike: flag('strike'),
    align: ALIGNS.includes(s.align) ? s.align : d.align,
  };
}
