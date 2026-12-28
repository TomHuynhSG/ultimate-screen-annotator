// A window belonging to another app, for the window-screenshot test.
import { app, BrowserWindow } from 'electron';
app.setPath('userData', process.argv[2]);
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); // keep painting when covered
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 620, height: 420, x: Number(process.argv[3]), y: Number(process.argv[4]), title: 'Annotator test window', alwaysOnTop: true });
  win.on('page-title-updated', (e) => e.preventDefault());
  await win.loadURL(`data:text/html,<body style="margin:0;background:rgb(20,90,200);color:white;font:16px sans-serif"><p style="padding:20px">${'Sharp glyph sample. '.repeat(12)}`);
  const raise = () => { win.setAlwaysOnTop(false); win.setAlwaysOnTop(true, 'floating'); win.moveTop(); };
  raise();
  setInterval(raise, 1000); // whoever is using the computer may open other windows
  setTimeout(() => app.exit(), 120000); // in case the test run dies; normally it closes us
});
