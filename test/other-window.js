// A window belonging to another app, for the window-screenshot tests.
// Arguments: a folder for its data, x and y, and maybe a title and a page to show.
import { app, BrowserWindow } from 'electron';
app.setPath('userData', process.argv[2]);
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); // keep painting when covered
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 620, height: 420, x: Number(process.argv[3]), y: Number(process.argv[4]), title: process.argv[5] ?? 'Annotator test window' });
  win.on('page-title-updated', (e) => e.preventDefault());
  if (process.argv[6]) await win.loadFile(process.argv[6]);
  else await win.loadURL(`data:text/html,<body style="margin:0;background:rgb(20,90,200);color:white;font:16px sans-serif"><p style="padding:20px">${'Sharp glyph sample. '.repeat(12)}`);
  // Lower levels, such as the default, do not reliably stay above other apps on Windows.
  win.setAlwaysOnTop(true, 'pop-up-menu');
  // Whoever is using the computer may put it away: come back until the test is over.
  win.on('minimize', () => { console.log('minimized'); setTimeout(() => win.restore(), 100); });
  setTimeout(() => app.exit(), 300000); // in case the test run dies; normally it closes us
});
