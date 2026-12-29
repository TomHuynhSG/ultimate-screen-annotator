// Opening the app when the user signs in. The system keeps this setting, and the user can also
// change it there (Task Manager, System Settings), so ask the system instead of trusting our own copy.

export function createStartup(app, { platform = process.platform, env = process.env } = {}) {
  const available = app.isPackaged && ['win32', 'darwin'].includes(platform);
  // The portable app runs from a temporary folder that is gone at the next sign-in: open the file the user started.
  const which = platform === 'win32' && env.PORTABLE_EXECUTABLE_FILE ? { path: env.PORTABLE_EXECUTABLE_FILE } : {};

  /** on: it will open at sign-in    blocked: macOS waits for the user to allow it */
  function read() {
    if (!available) return { on: false, blocked: false };
    const { openAtLogin, executableWillLaunchAtLogin, status } = app.getLoginItemSettings(which);
    if (platform === 'darwin') return { on: openAtLogin, blocked: status === 'requires-approval' };
    return { on: openAtLogin && executableWillLaunchAtLogin, blocked: false }; // the second is false if turned off in Task Manager
  }

  return {
    available,
    read,
    set(on) { if (available) app.setLoginItemSettings({ openAtLogin: on, ...which }); },
  };
}
