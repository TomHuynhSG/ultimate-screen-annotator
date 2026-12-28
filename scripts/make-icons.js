// Renders the app and tray icons from SVG. Run with: npm run icons
import { app, BrowserWindow } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const stroke = 'M20 66C32 40 42 26 50 30s-10 30 0 34 18-22 27-19-1 15 9 13';

const appIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect x="7" y="7" width="86" height="86" rx="20" fill="#1d4a3a"/>
  <path d="${stroke}" transform="translate(-2 3)" fill="none" stroke="#ffd21f" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const glyph = (color, width) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 16 78 62">
  <path d="${stroke}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const jobs = [
  ['icon.png', appIcon, 1024],
  ['tray.png', appIcon, 16], ['tray@2x.png', appIcon, 32],
  ['trayTemplate.png', glyph('#000', 11), 18], ['trayTemplate@2x.png', glyph('#000', 11), 36],
];

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL('about:blank');
  for (const [name, svg, size] of jobs) {
    const url = await win.webContents.executeJavaScript(`new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = c.height = ${size};
        c.getContext('2d').drawImage(img, 0, 0, ${size}, ${size});
        resolve(c.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('render failed'));
      img.src = 'data:image/svg+xml,' + encodeURIComponent(${JSON.stringify(svg)});
    })`);
    fs.writeFileSync(path.join(out, name), Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', name);
  }
  app.quit();
});
