import { ACTIONS, EDITOR_ONLY, WINDOWS_ONLY, actionLabel } from '../shared/actions.js';
import { GIF_RATES, VIDEO_RATES } from '../shared/config.js';
import { brightness, lookPreview } from '../overlay/draw.js';
import { LOOKS } from '../shared/looks.js';
import { createDisplay } from './display.js';
import { comboFromEvent, comboLabels, comboText } from '../shared/keys.js';

const api = window.annotator;
const $ = (selector) => document.querySelector(selector);
const rows = $('#rows'), shotRows = $('#shot-rows'), presentRows = $('#present-rows'), petRows = $('#pet-rows'); // some are on two pages
let state = null;
let listening = null; // { id, scope } while recording a shortcut

// -------------------------------------------------------------------- tabs

const tabs = [...document.querySelectorAll('[data-tab]')];
function openTab(name) {
  stopListening();
  for (const tab of tabs) {
    const active = tab.dataset.tab === name;
    if (active) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current');
    document.getElementById(tab.dataset.tab).hidden = !active;
  }
  $('main').scrollTop = 0;
  showPets(name === 'pets');
  if (name === 'changelog' && !$('#versions').children.length) import('./changelog.js').then((page) => page.showChangelog($('#versions')));
}
for (const tab of tabs) tab.addEventListener('click', () => openTab(tab.dataset.tab));

let toastTimer;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 5000);
}

// --------------------------------------------------------------- shortcuts

const SCOPE_NAMES = { global: 'any app', draw: 'while drawing' };

function binding(action, scope) {
  if (scope === 'global' && EDITOR_ONLY.has(action.id)) return '<td></td>';
  const combo = state.settings.shortcuts[action.id][scope];
  const active = listening?.id === action.id && listening.scope === scope;
  const taken = scope === 'global' && combo && state.unavailable.includes(action.id);
  const keys = active ? 'Press keys…'
    : combo ? comboLabels(combo, api.isMac).map((k) => `<kbd>${k}</kbd>`).join('')
      : '<span class="none">None</span>';
  const label = `${action.label}, ${SCOPE_NAMES[scope]}`;
  return `<td><div class="binding">
    <button class="record${active ? ' listening' : ''}${taken ? ' taken' : ''}" data-id="${action.id}" data-scope="${scope}"
      aria-label="${label}: ${combo ? comboLabels(combo, api.isMac).join(' ') : 'none'}. Change">${keys}</button>
    ${combo && !active ? `<button class="remove" data-id="${action.id}" data-scope="${scope}" title="Remove shortcut" aria-label="Remove shortcut for ${label}">✕</button>` : ''}
  </div>${taken ? '<span class="note">Used by another app</span>' : ''}</td>`;
}

let rowsShown = ''; // what the shortcut tables were made from

/** Made again only when a shortcut has changed, and not for every step of a slider. */
function renderShortcuts() {
  const { shortcuts, palette } = state.settings;
  const wanted = JSON.stringify([shortcuts, palette, state.unavailable, listening]);
  if (rowsShown === wanted) return;
  rowsShown = wanted;
  const { id, scope } = document.activeElement?.dataset ?? {};
  const list = document.activeElement?.closest('tbody');
  rows.innerHTML = shortcutRows(ACTIONS.filter((a) => !api.isMac || !WINDOWS_ONLY.has(a.id)));
  shotRows.innerHTML = shortcutRows(ACTIONS.filter((a) => a.group.startsWith('Screenshot')));
  presentRows.innerHTML = shortcutRows(ACTIONS.filter((a) => a.id === 'present'));
  petRows.innerHTML = shortcutRows(ACTIONS.filter((a) => ['pets', 'clearPets'].includes(a.id)));
  if (id) list?.querySelector(`.record[data-id="${id}"][data-scope="${scope}"]`)?.focus();
}

function shortcutRows(actions) {
  let group = '';
  return actions.map((a) => {
    const heading = a.group === group ? '' : `<tr class="group"><th colspan="3">${a.group}</th></tr>`;
    group = a.group;
    const dot = a.id.startsWith('color')
      ? `<i class="dot" style="background:${state.settings.palette[Number(a.id.slice(5)) - 1]}"></i>` : '';
    return `${heading}<tr><th scope="row">${dot}${a.label}</th>${binding(a, 'global')}${binding(a, 'draw')}</tr>`;
  }).join('');
}

function stopListening() {
  if (!listening) return;
  listening = null;
  api.recording(false);
  renderShortcuts();
}

async function assign(id, scope, combo) {
  const result = await api.assignShortcut(id, scope, combo);
  if (result.error === 'unsafe') {
    toast(`"Any app" shortcuts need ${api.isMac ? '⌃, ⌥ or ⌘' : 'Ctrl or Alt'}, or an F-key. Otherwise that key would stop working everywhere else.`);
    return false;
  }
  if (result.error) { toast('That key cannot be used as a shortcut.'); return false; }
  const others = result.movedFrom.filter((other) => other !== id).map(actionLabel);
  if (result.taken) toast(`${comboText(combo, api.isMac)} is already used by another app. Try a different one.`);
  else if (others.length) toast(`${comboText(combo, api.isMac)} was used by "${others.join('", "')}", which no longer has it.`);
  return true;
}

for (const list of [rows, shotRows, presentRows, petRows]) list.addEventListener('click', (e) => {
  const remove = e.target.closest('.remove');
  if (remove) { assign(remove.dataset.id, remove.dataset.scope, null); return; }
  const record = e.target.closest('.record');
  if (!record) return;
  const { id, scope } = record.dataset;
  const same = listening?.id === id && listening.scope === scope;
  stopListening();
  if (same) return;
  listening = { id, scope };
  api.recording(true); // pause global shortcuts so they can be re-used here
  renderShortcuts();
});

window.addEventListener('keydown', async (e) => {
  if (!listening) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.repeat) return;
  const { id, scope } = listening;
  // Esc cancels, except for the one action it is meant for.
  if (e.key === 'Escape' && !(id === 'exitDraw' && scope === 'draw')) { stopListening(); return; }
  const combo = comboFromEvent(e, api.isMac);
  if (!combo) return; // only modifiers so far
  if (await assign(id, scope, combo)) {
    listening = null;
    renderShortcuts();
  }
}, true);

window.addEventListener('blur', stopListening);
document.addEventListener('pointerdown', (e) => {
  if (listening && !e.target.closest('.record')) stopListening();
});

$('#reset').addEventListener('click', () => {
  stopListening();
  api.resetShortcuts();
  toast('Default shortcuts restored.');
});
$('#try').addEventListener('click', () => api.action('toggleDraw'));
for (const button of document.querySelectorAll('[data-link]')) {
  button.addEventListener('click', () => api.openLink(button.dataset.link));
}

// ---------------------------------------------------------- other settings

for (const [name, rates] of [['gif', GIF_RATES], ['video', VIDEO_RATES]]) {
  $(`[data-setting="${name}.fps"]`).append(...rates.map((fps) => new Option(`${fps} per second`, fps)));
}
if (api.isMac) $('#video-sound').remove(); // see recorder.js
if (api.isMac) $('#window-picker').remove(); // macOS has only the list, see screenshots.js

const fields = [...document.querySelectorAll('[data-setting]')];
const amount = (field, v) => ({ '%': `${Math.round(v * 100)}%`, px: `${v} px` })[field.dataset.unit] ?? `${Number(v)} s`;

for (const field of fields) {
  const [section, key] = field.dataset.setting.split('.');
  field.addEventListener(field.type === 'text' ? 'change' : 'input', () => {
    const value = field.type === 'checkbox' ? field.checked
      : field.type === 'range' ? Number(field.value) : field.value;
    api.updateSettings(key ? { [section]: { [key]: value } } : { [section]: value });
  });
}

function renderFields() {
  for (const field of fields) {
    const value = field.dataset.setting.split('.').reduce((o, k) => o[k], state.settings);
    if (field.type === 'checkbox') field.checked = value;
    else if (field.type !== 'text' || field !== document.activeElement) field.value = value;
    if (field.type === 'range') field.nextElementSibling.textContent = amount(field, value);
  }
  const { available, blocked } = state.startup;
  $('#login input').disabled = !available;
  $('#login-note').textContent = !available ? 'Available in the installed app.'
    : blocked ? 'macOS has not allowed this yet. Turn on Ultimate Screen Annotator in System Settings > General > Login Items.'
      : 'Opens by itself when you sign in to this computer.';
  $('#present-help').hidden = $('[data-tab=presenting]').hidden = api.isMac;
  const { outline, color, thickness } = state.settings.present;
  $('#outline-preview i').style.outline = outline ? `${thickness}px solid ${color}` : 'none';
  $('#present-now').textContent = state.presenting ? 'Stop presenting' : 'Choose a window…';
}

$('#present-now').addEventListener('click', () => api.action('present'));
$('#open-pets').addEventListener('click', () => { if (!state.pets.box) api.action('pets'); });
$('#choose-folder').addEventListener('click', () => api.chooseFolder());

function renderScreenshots() {
  $('#folder').textContent = state.screenshotFolder;
  $('#border-color').hidden = state.settings.border.match;
}

const display = createDisplay({ isMac: api.isMac, update: api.updateSettings });

let petSettings = null, petsOpen = false;
/** The Pets page is only made when it is opened, and only moves while it is. */
async function showPets(open) {
  petsOpen = open;
  if (open && !petSettings) {
    const { createPetSettings } = await import('./pets.js');
    petSettings ??= createPetSettings({ update: api.updateSettings });
    if (state) petSettings.render(state.settings.pets);
  }
  petSettings?.play(petsOpen);
}

/** The styles of a tool to choose from: numbered markers or arrows. */
function renderLooks(tool) {
  const { setting, styles } = LOOKS[tool], list = $(`#${setting}`);
  const look = state.settings[setting], color = state.settings.palette[state.settings.last.color];
  const key = JSON.stringify([look, color]);
  if (list.dataset.key === key) return;
  list.dataset.key = key;
  list.classList.toggle('dark', tool === 'arrow' && brightness(color) > 150); // or a white arrow would not show
  const focused = list.contains(document.activeElement) && document.activeElement.dataset.style;
  list.replaceChildren(...styles.map((s) => {
    const el = document.createElement('button');
    el.dataset.style = s.id;
    el.title = s.label;
    el.setAttribute('aria-label', s.label);
    el.setAttribute('aria-pressed', s.id === look.style);
    el.append(lookPreview(tool, { ...look, style: s.id }, color, 36));
    el.addEventListener('click', () => api.updateSettings({ [setting]: { style: s.id } }));
    return el;
  }));
  if (focused) list.querySelector(`[data-style="${focused}"]`)?.focus();
}

const palette = $('#palette');
function renderPalette() {
  const colors = state.settings.palette;
  if (!palette.children.length) {
    palette.innerHTML = colors.map((_, i) =>
      `<label><input type="color" data-index="${i}"><span>Colour ${i + 1}</span></label>`).join('');
    palette.addEventListener('input', (e) => {
      const next = [...state.settings.palette];
      next[Number(e.target.dataset.index)] = e.target.value;
      api.updateSettings({ palette: next });
    });
  }
  for (const input of palette.querySelectorAll('input')) {
    const color = colors[Number(input.dataset.index)];
    if (input.value !== color) input.value = color;
  }
}

api.onState((next) => {
  state = next;
  renderShortcuts();
  renderFields();
  renderScreenshots();
  renderPalette();
  Object.keys(LOOKS).forEach(renderLooks);
  display.render(state);
  petSettings?.render(state.settings.pets);
});

openTab(location.hash.slice(1) || 'shortcuts');
api.onCommand(openTab);
api.ready();
