// The few Windows calls needed to follow another app's window. Positions are in physical pixels.
import { createRequire } from 'node:module';

const DWMWA_EXTENDED_FRAME_BOUNDS = 9; // without the invisible border GetWindowRect includes
const [GW_HWNDNEXT, GW_HWNDPREV] = [2, 3];
const HWND_BOTTOM = 1;
const [SWP_NOSIZE, SWP_NOMOVE, SWP_NOACTIVATE] = [0x1, 0x2, 0x10];

export function loadWin32() {
  const koffi = createRequire(import.meta.url)('koffi');
  const user32 = koffi.load('user32.dll'), dwmapi = koffi.load('dwmapi.dll');
  const RECT = koffi.struct({ left: 'long', top: 'long', right: 'long', bottom: 'long' });
  const isWindow = user32.func('__stdcall', 'IsWindow', 'bool', ['intptr']);
  const isIconic = user32.func('__stdcall', 'IsIconic', 'bool', ['intptr']);
  const isVisible = user32.func('__stdcall', 'IsWindowVisible', 'bool', ['intptr']);
  const getWindow = user32.func('__stdcall', 'GetWindow', 'intptr', ['intptr', 'uint']);
  const setForeground = user32.func('__stdcall', 'SetForegroundWindow', 'bool', ['intptr']);
  const setPos = user32.func('__stdcall', 'SetWindowPos', 'bool', ['intptr', 'intptr', 'int', 'int', 'int', 'int', 'uint']);
  const getAttribute = dwmapi.func('__stdcall', 'DwmGetWindowAttribute', 'long', ['intptr', 'uint', koffi.out(koffi.pointer(RECT)), 'uint']);

  return {
    exists: isWindow,
    isMinimized: isIconic,
    activate: setForeground,
    bounds(hwnd) {
      const r = {};
      if (getAttribute(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, r, koffi.sizeof(RECT)) !== 0) return null;
      return { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top };
    },
    /** Nothing visible in between. (Windows slips hidden helper windows in.) */
    isRightBehind(hwnd, front) {
      let next = Number(getWindow(front, GW_HWNDNEXT));
      for (let i = 0; i < 100 && next && next !== hwnd && !isVisible(next); i++) next = Number(getWindow(next, GW_HWNDNEXT));
      return next === hwnd;
    },
    /** Put a window just behind another, and in the same place if `at` is given. */
    putBehind(hwnd, front, at = null) {
      const { x, y, width, height } = at ?? { x: 0, y: 0, width: 0, height: 0 };
      setPos(hwnd, front, x, y, width, height, SWP_NOACTIVATE | (at ? 0 : SWP_NOSIZE | SWP_NOMOVE));
    },
    /** Put a window just in front of another, at the given place. */
    putInFront(hwnd, behind, { x, y, width, height }) {
      let above = Number(getWindow(behind, GW_HWNDPREV));
      if (above === hwnd) above = Number(getWindow(hwnd, GW_HWNDPREV));
      setPos(hwnd, above, x, y, width, height, SWP_NOACTIVATE); // 0: nothing above, so at the top
    },
    putAtBottom(hwnd) { setPos(hwnd, HWND_BOTTOM, 0, 0, 0, 0, SWP_NOACTIVATE | SWP_NOSIZE | SWP_NOMOVE); },
  };
}
