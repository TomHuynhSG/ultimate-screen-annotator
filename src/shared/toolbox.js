// Building blocks shared by the floating toolbar and the screenshot editor.
import { ICONS, STEP_ICONS } from './icons.js';
import { COLOR_COUNT, actionLabel } from './actions.js';
import { SIZES } from './config.js';
import { comboText } from './keys.js';

export const button = (id, html = ICONS[id], extra = '') =>
  `<button data-action="${id}" class="${extra}">${html}</button>`;
export const group = (...items) => `<div class="group">${items.join('')}</div>`;
export const three = (...items) => `<div class="group three">${items.join('')}</div>`;
export const RULE = '<div class="rule"></div>';

export const swatches = () => group(...Array.from({ length: COLOR_COUNT }, (_, i) =>
  button(`color${i + 1}`, '<i></i>', 'swatch')));
export const sizes = () => three(
  button('thinner', ICONS.minus), '<div class="size" title="Line thickness"><i></i></div>', button('thicker', ICONS.plus),
);

/**
 * Reflect the state on every button: pressed, colour, size and tooltip.
 * With `tip`, the caller shows tooltips itself, from what tip(el, keys) was given.
 */
export function refresh(root, s, { isMac, tool, scopes, isOn = () => false, tip }) {
  const { palette, shortcuts } = s.settings;
  for (const el of root.querySelectorAll('[data-action]')) {
    const id = el.dataset.action;
    const on = id === tool || id === `color${s.colorIndex + 1}` || isOn(id);
    el.classList.toggle('on', on);
    if (id === 'step' && el.dataset.look !== s.settings.steps.style) {
      el.dataset.look = s.settings.steps.style;
      el.innerHTML = STEP_ICONS[el.dataset.look];
    }
    const combos = [...new Set(scopes.map((scope) => shortcuts[id]?.[scope]).filter(Boolean))];
    if (tip) tip(el, combos);
    else el.title = actionLabel(id) + (combos.length ? `  (${combos.map((c) => comboText(c, isMac)).join('  or  ')})` : '');
    el.setAttribute('aria-label', actionLabel(id));
    if (id.startsWith('color')) el.firstElementChild.style.background = palette[Number(id.slice(5)) - 1];
  }
  const dot = root.querySelector('.size i');
  if (dot) Object.assign(dot.style, { width: `${SIZES[s.size]}px`, height: `${SIZES[s.size]}px`, background: palette[s.colorIndex] });
}
