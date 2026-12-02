/**
 * Renders shots from the internal /render stage, frame by frame.
 *   node scripts/render-shots.cjs orbit dive-6-R1 walk-D [--out media-src/frames] [--from 0] [--to N] [--every 1] [--zones]
 * Needs the app running (BASE_URL, default http://localhost:3200).
 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const shots = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && !['--zones'].includes(args[i - 1])));
const BASE = process.env.BASE_URL || 'http://localhost:3200', OUT = path.resolve(opt('out', 'media-src/frames'));
const from = +opt('from', 0), every = +opt('every', 1), toArg = opt('to', null);
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.error('pageerror', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('console', m.text().slice(0, 300)); });
  page.setDefaultTimeout(0);
  await page.goto(BASE + '/render');
  const t0 = Date.now();
  await page.waitForFunction(() => window.__cin && window.__cin.ready, null, { timeout: 0, polling: 500 });
  console.log('stage ready in', ((Date.now() - t0) / 1000).toFixed(1), 's');
  if (args.includes('--zones')) {
    const z = await page.evaluate(() => window.__cin.zones(1));
    fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'zones.json'), JSON.stringify(z));
    console.log('zones written');
  }
  for (const id of shots) {
    const meta = await page.evaluate(id => window.__cin.shot(id), id), frames = meta.frames;
    const dir = path.join(OUT, id); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ ...meta, every }));
    const to = Math.min(frames - 1, toArg == null ? frames - 1 : +toArg);
    console.log(id, frames, 'frames');
    for (let i = from; i <= to; i += every) {
      const file = path.join(dir, `f${String(i).padStart(4, '0')}.jpg`);
      if (fs.existsSync(file) && !args.includes('--force')) continue;
      const t = Date.now();
      const url = await page.evaluate(i => window.__cin.frame(i), i);
      fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
      if (i % 12 === 0 || i === to) console.log(id, i, ((Date.now() - t) / 1000).toFixed(2) + 's');
    }
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
