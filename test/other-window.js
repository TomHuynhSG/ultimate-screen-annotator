// A window belonging to another app, for the window-screenshot test.
import { app, BrowserWindow } from 'electron';
app.setPath('userData', process.argv[2]);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 620, height: 420, x: 60, y: 60, title: 'Annotator test window', alwaysOnTop: true });
  win.on('page-title-updated', (e) => e.preventDefault());
  await win.loadURL(`data:text/html,<body style="margin:0;background:rgb(20,90,200);color:white;font:16px sans-serif"><p style="padding:20px">${'Sharp glyph sample. '.repeat(12)}`);
  setTimeout(() => app.exit(), 40000);
});
