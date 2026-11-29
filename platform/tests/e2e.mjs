/**
 * End-to-end tests (Playwright, headless Chromium).
 *   npm run build && npm run test:e2e
 * Starts `next start` on PORT (default 3100) unless BASE_URL is given.
 * Screenshots go to tests/shots/. Exits non-zero on any failure.
 */
import { createRequire } from 'module';
import { spawn } from 'child_process';
import { mkdirSync, existsSync, readFileSync } from 'fs';
import path from 'path';

// uses the project's playwright if installed, otherwise the machine-wide one (NODE_PATH)
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = process.env.PORT || 3100;
const BASE = process.env.BASE_URL || `http://localhost:${PORT}`;
const SHOTS = path.resolve('tests/shots'); mkdirSync(SHOTS, { recursive: true });
const results = []; let server = null;
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function up() { try { const r = await fetch(BASE + '/api/units'); return r.ok; } catch { return false; } }
if (!(await up())) {
  server = spawn('npx', ['next', 'start', '-p', String(PORT)], { stdio: 'ignore', detached: true });
  for (let i = 0; i < 60 && !(await up()); i++) await sleep(1000);
}

/* ---------------- API ---------------- */
{
  const all = await (await fetch(BASE + '/api/units')).json();
  ok('API lists every residence (9 floors × 6)', all.count === 54, `count ${all.count}`);
  ok('API ids are unique', new Set(all.units.map(u => u.id)).size === 54);
  const av = await (await fetch(BASE + '/api/units?status=available&bedrooms=1')).json();
  ok('API filters by status and bedrooms', av.units.every(u => u.status === 'available' && u.bedrooms === 1) && av.count > 0, `count ${av.count}`);
  ok('API returns 404 for an unknown unit', (await fetch(BASE + '/api/units/RT-9999')).status === 404);
  const bad = await fetch(BASE + '/api/leads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: '', phone: '1' }) });
  ok('API rejects an invalid lead', bad.status === 422);
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const S = (page, f, arg) => page.evaluate(f, arg);
const state = page => S(page, () => { const s = window.__store.getState(); return { mode: s.mode, focus: s.focus, selected: s.selected, panel: s.panel, tour: s.tour, caption: s.caption, walkLevel: s.walkLevel, lang: s.lang, fps: s.fps, style: s.style, time: s.time, quality: s.quality, favorites: s.favorites, compare: s.compare, units: s.units.length }; });
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png'), timeout: 180000 }).catch(e => console.log('  (screenshot failed)', e.message));
const waitFor = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout, polling: 250 }).then(() => true).catch(() => false);

const TQ = process.env.TEST_QUALITY || 'low';   // software WebGL in CI; use high on a GPU machine
async function open(viewport = { width: 960, height: 600 }, query = '?skipIntro=1') {
  query += (query ? '&' : '?') + 'quality=' + TQ;
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(150000);   // software-rendered WebGL in CI is slow
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE + '/' + query);
  const ready = await waitFor(page, () => window.__store?.getState().ready, null, 240000);
  return { page, errors, ready };
}

try {
  /* ---------------- cinematic intro ---------------- */
  {
    const { page, errors, ready } = await open(undefined, '');
    ok('Project builds and loads', ready);
    ok('Cinematic intro plays first', (await state(page)).mode === 'intro' && await page.isVisible('[data-testid=hero]'));
    await sleep(2500); await shot(page, '01-intro');
    await page.click('[data-testid=skip-intro]');
    ok('Skip intro switches to the explorer', await waitFor(page, () => window.__store.getState().mode === 'explore'));
    ok('No runtime errors during load and intro', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }

  const { page, errors } = await open();
  await sleep(2500); await shot(page, '02-building');

  /* ---------------- explorer: floors, lift-off, apartments ---------------- */
  await page.click('[data-testid=lv-5]');
  ok('Floor rail selects a floor', await waitFor(page, () => window.__store.getState().focus === 5));
  const lifting = await S(page, () => window.__rt().liftT > 0 || window.__rt().focus === 5);
  ok('Upper floors lift off the chosen floor', lifting);
  await waitFor(page, () => window.__rt().liftT === 0, null, 30000); await sleep(1500);
  ok('Cutaway applied after the lift-off', await S(page, () => window.__rt().focus === 5));
  ok('Detailed furniture streamed for the focused floor only', await waitFor(page, () => window.__rt().stats.instances > 0, null, 30000));
  await shot(page, '03-floor5');

  // select a residence by clicking the mini-map (exercises plan→unit lookup)
  const mm = await page.$('.minimap svg'); const box = { ...(await mm.boundingBox()) };
  const vb = await S(page, () => { const v = document.querySelector('.minimap svg').viewBox.baseVal; return { x: v.x, y: v.y, width: v.width, height: v.height }; });
  const toPx = (x, z) => [box.x + ((x - vb.x) / vb.width) * box.width, box.y + ((z - vb.y) / vb.height) * box.height];
  await page.mouse.click(...toPx(15.8, 12));   // Flat 02 on level 5
  ok('Mini-map selects a residence', await waitFor(page, () => window.__store.getState().selected === 'RT-0502'));
  ok('Residence drawer opens with its plan', await page.isVisible('[data-testid=unit-drawer] svg.plan'));
  ok('Apartment isolation fades the rest of the floor', await S(page, () => window.__rt().isoTarget > 0));
  await sleep(1800); await shot(page, '04-unit');
  await page.click('[data-testid=tab-calc]');
  const monthly = await page.textContent('[data-testid=monthly]');
  ok('Instalment calculator shows a monthly amount', /\d/.test(monthly || ''), monthly);
  await page.click('[data-testid=fav]'); await page.click('[data-testid=cmp]');
  let st = await state(page);
  ok('Favourites and compare toggles', st.favorites.includes('RT-0502') && st.compare.includes('RT-0502'));

  /* ---------------- availability, compare, booking ---------------- */
  await page.click('[data-testid=nav-availability]');
  ok('Availability panel opens', await page.isVisible('[data-testid=availability]'));
  await page.selectOption('[data-testid=f-status]', 'all');
  ok('Availability lists all 54 residences', /54|٥٤/.test(await page.textContent('[data-testid=count]')));
  await shot(page, '05-availability');
  const avail = await S(page, () => window.__store.getState().units.find(u => u.status === 'available' && u.level === 7));
  await page.click(`[data-testid=row-${avail.id}]`);
  ok('Choosing a row flies to that residence', await waitFor(page, id => window.__store.getState().selected === id && window.__store.getState().focus === 7, avail.id));
  await page.click('[data-testid=cmp]');
  await page.click('[data-testid=nav-compare]');
  ok('Compare table shows both residences', (await page.$$('.cmp thead th')).length === 3);
  await page.click('.sheet .x');
  await page.click('[data-testid=reserve]');
  ok('Reservation form opens prefilled', await page.isVisible('[data-testid=booking]') && (await page.inputValue('[data-testid=booking] select')) === avail.id);
  await page.click('[data-testid=send]');
  ok('Reservation form validates name and phone', await page.isVisible('.err'));
  await page.fill('input[name=name]', 'E2E Test'); await page.fill('input[name=phone]', '+966 500 000 000');
  await page.click('[data-testid=send]');
  ok('Reservation request is accepted by the API', await waitFor(page, () => !!document.querySelector('[data-testid=sent]'), null, 15000));
  const leadsFile = path.resolve('data/leads.jsonl');
  ok('Lead stored for the CRM adapter', existsSync(leadsFile) && readFileSync(leadsFile, 'utf8').includes(avail.id));
  await page.click('.sheet .x');

  /* ---------------- display settings ---------------- */
  await page.click('[data-testid=nav-settings]');
  await page.click('[data-testid=style-luxury]');
  ok('Interior style switches with its name banner', await waitFor(page, () => window.__store.getState().style === 'luxury' && +document.querySelector('[data-testid=style-banner]').dataset.count > 0, null, 20000));
  await page.click('[data-testid=time-night]');
  await page.click('[data-testid=fps-toggle]');
  await page.click('.sheet .x');
  await sleep(2500); await shot(page, '06-night-luxury');
  ok('Frame-rate meter reports a measured value', await waitFor(page, () => window.__store.getState().fps.avg > 0, null, 15000), (await state(page)).fps.avg + ' fps');
  await page.click('[data-testid=nav-settings]');
  await page.click('[data-testid=time-sunset]'); await page.click('[data-testid=q-low]');
  await page.click('[data-testid=q-high]');
  ok('Graphics tier changes', (await state(page)).quality === 'high');
  await page.click('[data-testid=q-medium]'); await page.click(`[data-testid=q-${TQ}]`);
  await page.click('[data-testid=time-day]'); await page.click('[data-testid=style-scandi]');
  await page.click('.sheet .x');
  await page.click('[data-testid=lv-all]'); await sleep(800);
  await page.click('[data-testid=nav-settings]'); await page.click('[data-testid=explode]'); await page.click('.sheet .x');
  ok('Floors separate in the exploded view', await waitFor(page, () => window.__store.getState().exploded && window.__rt().exploded));
  await sleep(2500); await shot(page, '07-exploded');
  await page.click('[data-testid=nav-settings]'); await page.click('[data-testid=explode]'); await page.click('.sheet .x');

  /* ---------------- walk mode with collision ---------------- */
  await page.click('[data-testid=lv-3]'); await sleep(600);
  await page.click('[data-testid=mode-walk]');
  ok('Walk mode starts at eye level', await waitFor(page, () => window.__store.getState().mode === 'walk'));
  await sleep(1200);
  const p0 = await S(page, () => ({ ...window.__bus.cam }));
  await page.keyboard.down('ArrowUp'); await sleep(2500); await page.keyboard.up('ArrowUp');
  const p1 = await S(page, () => ({ ...window.__bus.cam }));
  ok('Arrow keys move the visitor', Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.05, `${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2)} m`);
  // walk into a wall for a while; collision must keep the visitor in free space
  await page.keyboard.down('ArrowLeft'); await sleep(4000); await page.keyboard.up('ArrowLeft');
  const freeNow = await S(page, () => { const c = window.__bus.cam; return window.__rt().ctx.grid.free(c.lv, c.x, c.z, 0.15); });
  ok('Collision keeps the visitor out of walls and furniture', freeNow);
  ok('Caption names the current room', !!(await state(page)).caption);
  await shot(page, '08-walk');
  await page.keyboard.press('PageUp');
  ok('PageUp walks to the next floor', await waitFor(page, () => window.__store.getState().walkLevel === 4, null, 15000));
  await waitFor(page, () => !document.getElementById('fade') || +getComputedStyle(document.getElementById('fade')).opacity < 0.05, null, 15000);
  Object.assign(box, await (await page.$('.minimap svg')).boundingBox());   // the map moves up in walk mode
  await page.mouse.click(...toPx(9.6, 6.5));   // corridor on the mini-map
  ok('Mini-map click teleports in walk mode', await waitFor(page, () => Math.abs(window.__bus.cam.z - 6.5) < 0.6, null, 15000));

  /* ---------------- tours ---------------- */
  await S(page, () => document.pointerLockElement && document.exitPointerLock());   // a visitor presses Esc to release mouse-look
  await page.click('[data-testid=mode-explore]'); await sleep(500);
  await page.click('[data-testid=mode-tour]');
  ok('Building tour starts', await waitFor(page, () => window.__store.getState().tour?.segCount > 5, null, 20000));
  await sleep(3000); await shot(page, '09-tour-exterior');
  await page.click('[data-testid=tour-play]');
  const pr0 = (await state(page)).tour.progress; await sleep(1500); const pr1 = (await state(page)).tour.progress;
  ok('Pause holds the camera', !((await state(page)).tour.playing) && pr0 === pr1);
  await page.click('[data-testid=tour-play]'); await page.click('[data-testid=speed-2]');
  ok('Resume and playback speed', (await state(page)).tour.playing && (await state(page)).tour.speed === 2);
  // skip through every scene and check the camera is never inside geometry
  let collisions = 0, roomsSeen = new Set(), segs = (await state(page)).tour.segCount;
  for (let i = 1; i < segs; i++) {
    await page.click('[data-testid=tour-skip]');
    await waitFor(page, n => window.__store.getState().tour?.seg >= n, i, 20000);
    for (let k = 0; k < 6; k++) {
      await sleep(400);
      const r = await S(page, () => { const c = window.__bus.cam, s = window.__store.getState(); return { lv: c.lv, free: c.lv < 0 || window.__rt().ctx.grid.free(c.lv, c.x, c.z, 0.08), room: s.caption?.room }; });
      if (!r.free) collisions++; if (r.room) roomsSeen.add(r.room);
    }
    if (i === 4) await shot(page, '10-tour-interior');
  }
  ok('Tour camera never passes through walls or furniture', collisions === 0, `${collisions} samples blocked`);
  ok('Tour caption follows floor and room', roomsSeen.size >= 4, [...roomsSeen].slice(0, 6).join(', '));
  await page.click('[data-testid=tour-restart]');
  ok('Restart returns to the first scene', await waitFor(page, () => window.__store.getState().tour?.seg === 0, null, 20000));
  await page.click('[data-testid=tour-exit]');
  ok('Exit returns to the explorer', await waitFor(page, () => window.__store.getState().mode === 'explore'));
  await S(page, () => window.__store.getState().startTour('unit', 'RT-0803'));
  ok('Individual residence tour for any unit', await waitFor(page, () => window.__store.getState().tour?.segCount === 2 && window.__store.getState().tour?.kind === 'unit', null, 20000));
  await sleep(3500); await shot(page, '11-unit-tour');
  await S(page, () => window.__store.getState().stopTour());

  /* ---------------- Arabic / RTL ---------------- */
  await page.click('[data-testid=lang]');
  ok('Arabic switches the page to right-to-left', await waitFor(page, () => document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar'));
  ok('Navigation is translated', /الوحدات المتاحة/.test(await page.textContent('.nav')));
  await S(page, () => window.__store.getState().set({ focus: 2, selected: 'RT-0203' })); await sleep(2500);
  await shot(page, '12-arabic');
  await page.click('[data-testid=lang]');
  ok('No runtime errors in the main session', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();

  /* ---------------- phone ---------------- */
  {
    const { page, errors, ready } = await open({ width: 390, height: 780 });
    ok('Phone layout loads', ready);
    await sleep(1500);
    await page.click('.burger'); ok('Phone menu opens', await page.isVisible('.nav nav.open'));
    await page.click('.burger');
    await S(page, () => window.__store.getState().set({ focus: 6, selected: 'RT-0601' })); await sleep(2000);
    const db = await (await page.$('[data-testid=unit-drawer]')).boundingBox();
    ok('Residence details become a bottom sheet', db && db.y > 200 && db.width >= 380);
    await shot(page, '13-phone');
    ok('No horizontal overflow on phones', await S(page, () => document.documentElement.scrollWidth <= window.innerWidth));
    ok('No runtime errors on phone', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (e) { ok('Unexpected test failure', false, e.stack); }

await browser.close();
if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
const failed = results.filter(r => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
