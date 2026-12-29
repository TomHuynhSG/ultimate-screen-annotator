// Gives memory back after something big was closed: the pets, a screenshot, a recording, Settings.
// Chromium keeps the graphics memory of a closed window for later, and tidies up only while it is
// drawing. This app then mostly draws nothing at all, so it would keep it for as long as it runs.
import { app } from 'electron';

const AFTER = 2000;       // ms after the last window was closed
const AGAIN = 5000;       // look again this much later if it is not a good moment
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** window(): one that is always there    busy(): not now, something else is going on */
export function createMemory({ window, busy }) {
  let timer = 0;
  let stopped = false;
  let released = 0;

  function soon(wait = AFTER) {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(release, wait);
  }

  async function release() {
    const win = window();
    if (stopped || !win || win.isDestroyed()) return;
    if (busy()) { soon(AGAIN); return; }
    const contents = win.webContents, tools = contents.debugger;
    if (tools.isAttached()) return;
    try {
      tools.attach();
      // Repeating a level does nothing, so end with the other one: then this works the next time too.
      for (const level of ['critical', 'moderate']) {
        await tools.sendCommand('Memory.simulatePressureNotification', { level });
        await sleep(300);
      }
      released++;
    } catch (err) {
      if (!stopped && !win.isDestroyed()) console.error('Memory could not be given back:', err.message);
    } finally {
      if (!win.isDestroyed() && tools.isAttached()) tools.detach();
    }
  }

  app.on('browser-window-created', (_e, win) => win.once('closed', () => soon()));
  return {
    /** Something big was put away without closing its window. */
    soon: () => soon(),
    stop() { stopped = true; clearTimeout(timer); },
    /** For the tests: how many times. */
    get released() { return released; },
  };
}
