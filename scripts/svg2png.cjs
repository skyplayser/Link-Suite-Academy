// SVG → PNG mit transparentem Hintergrund. Run: npx electron svg2png.cjs <in.svg> <out.png> <größe>
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const args = process.argv.slice(process.argv.findIndex((a) => a.endsWith('svg2png.cjs')) + 1);
const [input, output, size = '1024'] = args;
app.whenReady().then(async () => {
  const N = Number(size);
  const w = new BrowserWindow({ show: false, width: N, height: N, transparent: true, frame: false, webPreferences: { offscreen: true } });
  w.webContents.setFrameRate(1);
  const svg = fs.readFileSync(input).toString('base64');
  const html = `<html><body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,${svg}" width="${N}" height="${N}" style="display:block"></body></html>`;
  await w.loadURL('data:text/html;base64,' + Buffer.from(html).toString('base64'));
  await new Promise((r) => setTimeout(r, 600));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: N, height: N });
  fs.writeFileSync(output, img.resize({ width: N, height: N }).toPNG());
  app.quit();
});
