// Pilote Chromium headless : rend chaque image (three.js) et l'envoie à ffmpeg.
// usage : node render.js out.mp4 [fps]          → vidéo complète (sans son)
//         node render.js --stills dir t1 t2 ...  → images de contrôle
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = __dirname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
(async () => {
  await new Promise((r) => server.listen(0, r));
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('console', (m) => console.log('[page]', m.text()));
  page.on('pageerror', (e) => { console.error('[pageerror]', e.message); process.exit(1); });
  const EP = process.env.EP || 'main', BUILD = process.env.BUILD || 'build';
  await page.goto(`http://localhost:${port}/web/index.html?ep=${EP}&build=${BUILD}`);
  await page.waitForFunction('window.ready === true', null, { timeout: 120000 });
  const args = process.argv.slice(2);
  if (args[0] === '--stills') {
    const dir = args[1]; fs.mkdirSync(dir, { recursive: true });
    for (const t of args.slice(2)) {
      const w = await page.evaluate((t) => window.renderAt(t), parseFloat(t));
      if (Array.isArray(w) && w.length) console.log('WARN', t, [...new Set(w)].join(' | '));
      await page.screenshot({ path: path.join(dir, `t${parseFloat(t).toFixed(2)}.jpg`), type: 'jpeg', quality: 85 });
    }
  } else {
    const out = args[0], fps = parseInt(args[1] || '30');
    const END = await page.evaluate('window.END');
    const n = Math.ceil(END * fps);
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now(); const warns = [];
    for (let i = 0; i < n; i++) {
      const w = await page.evaluate((t) => window.renderAt(t), i / fps);
      if (Array.isArray(w) && w.length) warns.push(`${(i / fps).toFixed(2)}s ${[...new Set(w)].join(' | ')}`);
      const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i % 30 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r));
    console.log(`avertissements IK : ${warns.length}`); warns.slice(0, 40).forEach((w) => console.log('WARN', w));
  }
  await browser.close(); server.close();
})();
