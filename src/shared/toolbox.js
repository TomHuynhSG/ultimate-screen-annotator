// Building blocks shared by the floating toolbar and the screenshot editor.
import { ARROW_ICONS, ICONS, STEP_ICONS } from './icons.js';
import { actionLabel } from './actions.js';
import { SIZES } from './config.js';
import { BARS, shown } from './layout.js';
import { LOOKS } from './looks.js';
import { comboText } from './keys.js';

export const button = (id, html = ICONS[id], extra = '') =>
  `<button data-action="${id}" class="${extra}">${html}</button>`;
export const group = (...items) => `<div class="group">${items.join('')}</div>`;
const BUTTONS = { toggleFade: [ICONS.fade, 'timer'], clear: [ICONS.clear, 'danger'], openSettings: [ICONS.settings] };
const LOOK_ICONS = { step: STEP_ICONS, arrow: ARROW_ICONS };
/** The button for any action on a toolbar. */
export const itemButton = (id) => (id.startsWith('color') ? button(id, '<i></i>', 'swatch') : button(id, ...(BUTTONS[id] ?? [])));
export const three = (...items) => `<div class="group three">${items.join('')}</div>`;
export const RULE = '<div class="rule"></div>';

export const sizes = () => three(
  button('thinner', ICONS.minus), '<div class="size" title="Line thickness"><i></i></div>', button('thicker', ICONS.plus),
);

/** A button for each thickness; `chosen` is the pressed one. */
export const thicknesses = (chosen) => SIZES.map((size, i) => {
  const label = `Thickness ${i + 1}`, on = i === chosen;
  return `<button tabindex="-1" data-thickness="${i}" title="${label}" aria-label="${label}" aria-pressed="${on}" class="thickness${on ? ' on' : ''}"><i style="width: ${size}px; height: ${size}px"></i></button>`;
}).join('');

/** Make the floating bars of this window as see-through as the user likes. In CSS: --bar-opacity. */
export const applyTransparency = ({ toolbar }) => document.documentElement.style.setProperty('--bar-opacity', 1 - toolbar.transparency);

/** Drawings stay after drawing, so this does too, in the last section. */
const STAYS = new Set(['clear']);

/** All sections of a bar as the user arranged them, without empty ones. */
export function sections(bar, layout, { usable = () => true, idle = false } = {}) {
  let html = '';
  const staying = idle ? BARS[bar].filter((s) => !s.always).flatMap((s) => shown(layout, s.name)).filter((id) => STAYS.has(id)) : [];
  for (const { name, kind, always } of BARS[bar]) {
    const ids = shown(layout, name).filter(usable);
    if (name === BARS[bar].at(-1).name) ids.unshift(...staying);
    if (!ids.length || (idle && !always)) continue;
    if (kind === 'size') { html += `${shown(layout, 'colours').length ? '' : RULE}${sizes()}`; continue; }
    html += RULE + (ids.length === 3 && name !== 'tools' && kind === 'button' ? three : group)(...ids.map(itemButton));
  }
  return html;
}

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
    const look = LOOKS[id] && s.settings[LOOKS[id].setting].style;
    if (look && el.dataset.look !== look) {
      el.dataset.look = look;
      el.innerHTML = LOOK_ICONS[id][look];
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
