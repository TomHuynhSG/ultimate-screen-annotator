// The looks of numbered markers.
export const STEP_STYLES = [
  { id: 'filled', label: 'Filled circle' },
  { id: 'outline', label: 'Circle with white inside' },
  { id: 'ring', label: 'See-through circle' },
  { id: 'square', label: 'Filled square' },
  { id: 'squareOutline', label: 'Square with white inside' },
  { id: 'plain', label: 'Number only' },
];

export const nextStepStyle = (style) => STEP_STYLES[(STEP_STYLES.findIndex((s) => s.id === style) + 1) % STEP_STYLES.length].id;

/** 1, 2, 3… or A, B … Z, AA, AB… */
export function stepLabel(number, letters = false) {
  if (!letters) return String(number);
  let text = '';
  for (let n = number; n > 0; n = Math.floor((n - 1) / 26)) text = String.fromCharCode(65 + ((n - 1) % 26)) + text;
  return text;
}
