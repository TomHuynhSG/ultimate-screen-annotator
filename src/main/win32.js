// The few Windows calls needed to follow another app's window, and to copy a file.
// Positions are in physical pixels.
import { createRequire } from 'node:module';

const DWMWA_EXTENDED_FRAME_BOUNDS = 9; // without the invisible border GetWindowRect includes
const [GW_HWNDNEXT, GW_HWNDPREV] = [2, 3];
const DWMWA_CLOAKED = 14; // there, but not shown: on another desktop, or an app that is asleep
const GWL_EXSTYLE = -20;
const [WS_EX_TRANSPARENT, WS_EX_TOOLWINDOW] = [0x20, 0x80];
const HWND_BOTTOM = 1;
const [SWP_NOSIZE, SWP_NOMOVE, SWP_NOACTIVATE] = [0x1, 0x2, 0x10];

const CF_HDROP = 15;
const GMEM_MOVEABLE = 0x2;

let clipboardCalls = null; // looked up once, at the first copy

function loadClipboard() {
  const koffi = createRequire(import.meta.url)('koffi');
  const user32 = koffi.load('user32.dll'), kernel32 = koffi.load('kernel32.dll');
  const open = user32.func('__stdcall', 'OpenClipboard', 'bool', ['intptr']);
  const empty = user32.func('__stdcall', 'EmptyClipboard', 'bool', []);
  const setData = user32.func('__stdcall', 'SetClipboardData', 'intptr', ['uint', 'intptr']);
  const close = user32.func('__stdcall', 'CloseClipboard', 'bool', []);
  const alloc = kernel32.func('__stdcall', 'GlobalAlloc', 'intptr', ['uint', 'size_t']);
  const lock = kernel32.func('__stdcall', 'GlobalLock', 'intptr', ['intptr']);
  const unlock = kernel32.func('__stdcall', 'GlobalUnlock', 'bool', ['intptr']);
  const free = kernel32.func('__stdcall', 'GlobalFree', 'intptr', ['intptr']);
  const move = kernel32.func('__stdcall', 'RtlMoveMemory', 'void', ['intptr', 'void *', 'size_t']);
  const count = user32.func('__stdcall', 'GetClipboardSequenceNumber', 'uint', []);
  return { count, open, empty, setData, close, alloc, lock, unlock, free, move };
}

/** A number that is different after every copy, by any app. */
export function clipboardCount() {
  clipboardCalls ??= loadClipboard();
  return clipboardCalls.count();
}

/** Put a file on the clipboard, as Ctrl+C in Explorer does. */
export function copyFileWin32(file, win) {
  clipboardCalls ??= loadClipboard();
  const { open, empty, setData, close, alloc, lock, unlock, free, move } = clipboardCalls;

  // DROPFILES: where the list starts, a point and a flag that do not matter, "wide characters";
  // then the names, each ending in a zero, with one more zero at the end.
  const header = Buffer.alloc(20);
  header.writeUInt32LE(20, 0);
  header.writeUInt32LE(1, 16);
  const data = Buffer.concat([header, Buffer.from(`${file}\0\0`, 'utf16le')]);

  if (!open(win.getNativeWindowHandle().readBigInt64LE())) throw new Error('Another app is using the clipboard.');
  try {
    empty();
    const memory = alloc(GMEM_MOVEABLE, data.length);
    move(lock(memory), data, data.length);
    unlock(memory);
    if (!setData(CF_HDROP, memory)) { // otherwise the memory now belongs to the clipboard
      free(memory);
      throw new Error('The clipboard did not accept the file.');
    }
  } finally {
    close();
  }
}

export function loadWin32() {
  const koffi = createRequire(import.meta.url)('koffi');
  const user32 = koffi.load('user32.dll'), dwmapi = koffi.load('dwmapi.dll');
  const RECT = koffi.struct({ left: 'long', top: 'long', right: 'long', bottom: 'long' });
  const isWindow = user32.func('__stdcall', 'IsWindow', 'bool', ['intptr']);
  const isIconic = user32.func('__stdcall', 'IsIconic', 'bool', ['intptr']);
  const isVisible = user32.func('__stdcall', 'IsWindowVisible', 'bool', ['intptr']);
  const getWindow = user32.func('__stdcall', 'GetWindow', 'intptr', ['intptr', 'uint']);
  const getForeground = user32.func('__stdcall', 'GetForegroundWindow', 'intptr', []);
  const setForeground = user32.func('__stdcall', 'SetForegroundWindow', 'bool', ['intptr']);
  const setPos = user32.func('__stdcall', 'SetWindowPos', 'bool', ['intptr', 'intptr', 'int', 'int', 'int', 'int', 'uint']);
  const getAttribute = dwmapi.func('__stdcall', 'DwmGetWindowAttribute', 'long', ['intptr', 'uint', koffi.out(koffi.pointer(RECT)), 'uint']);
  const getFlag = dwmapi.func('__stdcall', 'DwmGetWindowAttribute', 'long', ['intptr', 'uint', koffi.out('uint *'), 'uint']);
  const getTop = user32.func('__stdcall', 'GetTopWindow', 'intptr', ['intptr']);
  const getLong = user32.func('__stdcall', 'GetWindowLongW', 'long', ['intptr', 'int']);
  const getText = user32.func('__stdcall', 'GetWindowTextW', 'int', ['intptr', 'void *', 'int']);
  const getClass = user32.func('__stdcall', 'GetClassNameW', 'int', ['intptr', 'void *', 'int']);
  const text = (read, hwnd) => {
    const buffer = Buffer.alloc(1024);
    return buffer.toString('utf16le', 0, read(hwnd, buffer, buffer.length / 2) * 2);
  };
  const isCloaked = (hwnd) => {
    const flag = [0];
    return getFlag(hwnd, DWMWA_CLOAKED, flag, 4) === 0 && flag[0] !== 0;
  };

  return {
    /** The windows that the user can see, front to back: { hwnd, name }. Not the desktop and the taskbar. */
    list() {
      const found = [], seen = new Set();
      for (let hwnd = Number(getTop(0)); hwnd && !seen.has(hwnd); hwnd = Number(getWindow(hwnd, GW_HWNDNEXT))) {
        seen.add(hwnd); // the order can change while we go through it
        if (!isVisible(hwnd) || isIconic(hwnd) || getLong(hwnd, GWL_EXSTYLE) & (WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW)) continue;
        const name = text(getText, hwnd);
        if (name && !isCloaked(hwnd) && text(getClass, hwnd) !== 'Progman') found.push({ hwnd, name });
      }
      return found;
    },
    exists: isWindow,
    isMinimized: isIconic,
    active: () => Number(getForeground()),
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
