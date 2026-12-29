// Tools that come in several looks. Choosing such a tool again goes to its next look.
import { STEP_STYLES } from './steps.js';

export const ARROW_STYLES = [
  { id: 'open', label: 'Open head' },
  { id: 'solid', label: 'Solid head' },
  { id: 'tapered', label: 'Tapered' },
  { id: 'double', label: 'Points both ways' },
  { id: 'dot', label: 'Starts with a dot' },
  { id: 'dashed', label: 'Dashed line' },
];

/** `setting`: where the chosen look is kept. */
export const LOOKS = {
  step: { setting: 'steps', styles: STEP_STYLES },
  arrow: { setting: 'arrows', styles: ARROW_STYLES },
};

/** The change of settings that gives a tool its next look. */
export function nextLook(id, settings) {
  const { setting, styles } = LOOKS[id];
  const now = styles.findIndex((s) => s.id === settings[setting].style);
  return { [setting]: { style: styles[(now + 1) % styles.length].id } };
}
