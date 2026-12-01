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

const { chromium } = createRequire(import.meta.url)('playwright');   // project install or the machine-wide one
const PORT = process.env.PORT || 3100, BASE = process.env.BASE_URL || `http://localhost:${PORT}`;
const SHOTS = path.resolve('tests/shots'); mkdirSync(SHOTS, { recursive: true });
const TQ = process.env.TEST_QUALITY || 'low';   // software WebGL in CI; use high on a GPU machine
const results = []; let server = null;
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const up = async () => { try { return (await fetch(BASE + '/api/units')).ok; } catch { return false; } };
if (!(await up())) { server = spawn('npx', ['next', 'start', '-p', String(PORT)], { stdio: 'ignore', detached: true }); for (let i = 0; i < 60 && !(await up()); i++) await sleep(1000); }

/* ---------------- API ---------------- */
{
  const all = await (await fetch(BASE + '/api/units')).json();
  ok('API lists every residence (8 floors × 6)', all.count === 48, `count ${all.count}`);
  ok('API ids are unique and none is on the amenity floor', new Set(all.units.map(u => u.id)).size === 48 && all.units.every(u => u.level >= 2));
  const av = await (await fetch(BASE + '/api/units?status=available&bedrooms=1')).json();
  ok('API filters by status and bedrooms', av.count > 0 && av.units.every(u => u.status === 'available' && u.bedrooms === 1));
  ok('API returns 404 for an unknown unit', (await fetch(BASE + '/api/units/K1-9999')).status === 404);
  ok('API rejects an invalid lead', (await fetch(BASE + '/api/leads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: '', phone: '1' }) })).status === 422);
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const S = (page, f, arg) => page.evaluate(f, arg);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png'), timeout: 180000 }).catch(e => console.log('  (screenshot failed)', e.message));
const waitFor = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout, polling: 250 }).then(() => true).catch(() => false);
async function open(viewport = { width: 1100, height: 680 }) {
  const page = await browser.newPage({ viewport }); page.setDefaultTimeout(150000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(`${BASE}/?quality=${TQ}`);
  await waitFor(page, () => !!window.__store, null, 60000);
  return { page, errors };
}

try {
  const { page, errors } = await open();
  /* ---------------- home: film, no live 3D of the exterior ---------------- */
  ok('Home shows the building film', await page.isVisible('[data-testid=home] video') && (await S(page, () => document.querySelector('.home-video').getAttribute('src'))) === '/media/hero.mp4');
  ok('Hero film file is served', (await fetch(BASE + '/media/hero.mp4', { method: 'HEAD' })).ok);
  ok('No map, building tour or film buttons', !(await page.$('.minimap')) && !(await page.$('[data-testid=nav-tour]')) && !(await page.$('[data-testid=nav-film]')) && !(await page.$('.dock')));
  await page.hover('[data-testid=lv-6]');
  ok('Hovering a floor shows its availability and starting price', await page.isVisible('[data-testid=floor-card]'));
  ok('Level 1 is the gym and prayer floor', /Gym/.test(await page.textContent('[data-testid=lv-1]')));
  await shot(page, '01-home');

  /* ---------------- floor model ---------------- */
  await page.click('[data-testid=lv-5]');
  ok('Choosing a floor opens its model', await waitFor(page, () => window.__store.getState().focus === 5 && window.__store.getState().ready, null, 240000));
  ok('Only the chosen floor is drawn', await waitFor(page, () => window.__rt() && window.__rt().focus === 5, null, 30000));
  ok('One staircase only', await S(page, () => window.__rt().project.stairs.length === 1 && window.__rt().project.groundStairs.length === 1));
  ok('Only the luxury interior is offered', await S(page, () => window.__rt().style === 'luxury') && !(await page.$('[data-testid=style-scandi]')));
  await sleep(4000); await shot(page, '02-floor');

  /* ---------------- residence: details, price, walkthrough film ---------------- */
  const pick = await S(page, () => { const u = window.__store.getState().units.find(x => x.type === 'B' && x.status === 'available'); window.__store.getState().set({ focus: u.level, selected: u.id }); return u.id; });
  await page.waitForSelector('[data-testid=unit-drawer] svg.plan');
  ok('Residence drawer shows price and plan', (await page.$$('[data-testid=unit-drawer] svg.plan .lbl')).length >= 4 && /\d/.test(await page.textContent('.drawer .price')));
  await sleep(2500); await shot(page, '03-unit');
  await page.click('[data-testid=tab-calc]');
  ok('Instalment calculator shows a monthly amount', /\d/.test((await page.textContent('[data-testid=monthly]')) || ''));
  await page.click('[data-testid=fav]'); await page.click('[data-testid=cmp]');
  ok('Favourites and compare toggles', await S(page, id => { const s = window.__store.getState(); return s.favorites.includes(id) && s.compare.includes(id); }, pick));
  await page.click('[data-testid=unit-tour]');
  const src = await page.getAttribute('[data-testid=tour-video]', 'src').catch(() => null);
  ok('Walkthrough opens the film for that residence type', src === '/media/tours/B.mp4', String(src));
  ok('Walkthrough film file is served', src && (await fetch(BASE + src, { method: 'HEAD' })).ok);
  ok('Walkthrough lists the rooms and the price', (await page.$$('.chips button')).length >= 4 && /\d/.test(await page.textContent('.tour-price')));
  await shot(page, '04-walkthrough');
  await page.click('.sheet .x');
  for (const t of ['A', 'B', 'C', 'D', 'E', 'F']) ok(`Walkthrough film exists for type ${t}`, (await fetch(`${BASE}/media/tours/${t}.mp4`, { method: 'HEAD' })).ok);

  /* ---------------- availability, compare, booking ---------------- */
  await page.click('[data-testid=nav-availability]');
  await page.selectOption('[data-testid=f-status]', 'all');
  ok('Availability lists all 48 residences', /48|٤٨/.test(await page.textContent('[data-testid=count]')));
  await shot(page, '05-availability');
  const avail = await S(page, () => window.__store.getState().units.find(u => u.status === 'available' && u.level === 7));
  await page.click(`[data-testid=row-${avail.id}]`);
  ok('Choosing a row opens that residence', await waitFor(page, id => window.__store.getState().selected === id && window.__store.getState().focus === 7, avail.id));
  await page.click('[data-testid=cmp]'); await page.click('[data-testid=nav-compare]');
  ok('Compare table shows both residences', (await page.$$('.cmp thead th')).length === 3);
  await page.click('.sheet .x');
  await page.click('[data-testid=reserve]');
  await page.click('[data-testid=send]');
  ok('Reservation form validates name and phone', await page.isVisible('.err'));
  await page.fill('input[name=name]', 'E2E Test'); await page.fill('input[name=phone]', '+968 7000 0000');
  await page.click('[data-testid=send]');
  ok('Reservation request is accepted', await waitFor(page, () => !!document.querySelector('[data-testid=sent]'), null, 15000));
  const leads = path.resolve('data/leads.jsonl');
  ok('Lead stored for the CRM adapter', existsSync(leads) && readFileSync(leads, 'utf8').includes(avail.id));
  await page.click('.sheet .x');

  /* ---------------- amenity floor, shops, back home ---------------- */
  await page.click('[data-testid=lv-1]');
  ok('Level 1 has a gym and prayer rooms, no residences', await waitFor(page, () => { const r = window.__rt(); return r.focus === 1 && r.ctx.rooms.some(x => x.lv === 1 && x.flat === 'Gym') && r.ctx.rooms.some(x => x.lv === 1 && x.flat === 'Prayer rooms') && !window.__store.getState().units.some(u => u.level === 1); }, null, 30000));
  await sleep(4000); await shot(page, '06-amenity');
  await page.click('[data-testid=lv-0]'); await sleep(3000); await shot(page, '07-shops');
  await page.click('[data-testid=back]');
  ok('Back returns to the building film', await waitFor(page, () => window.__store.getState().focus === -1) && await page.isVisible('[data-testid=home]'));

  /* ---------------- Arabic ---------------- */
  await page.click('[data-testid=lang]');
  ok('Arabic switches the page to right-to-left', await waitFor(page, () => document.documentElement.dir === 'rtl'));
  ok('Arabic brand name', /كثبان/.test(await page.textContent('.nav')));
  await sleep(800); await shot(page, '08-arabic');
  await page.click('[data-testid=lang]');
  ok('No runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();

  /* ---------------- phone ---------------- */
  {
    const { page, errors } = await open({ width: 390, height: 780 });
    await sleep(1000); await shot(page, '09-phone-home');
    ok('No horizontal overflow on phones', await S(page, () => document.documentElement.scrollWidth <= window.innerWidth));
    await page.click('.burger'); ok('Phone menu opens', await page.isVisible('.nav nav.open')); await page.click('.burger');
    await S(page, () => window.__store.getState().set({ focus: 6, selected: 'K1-0601' }));
    await waitFor(page, () => window.__store.getState().ready, null, 240000); await sleep(3000);
    const db = await (await page.$('[data-testid=unit-drawer]')).boundingBox();
    ok('Residence details become a bottom sheet', db && db.y > 200 && db.width >= 380);
    await shot(page, '10-phone-unit');
    ok('No runtime errors on phone', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.close();
  }
} catch (e) { ok('Unexpected test failure', false, e.stack); }

await browser.close();
if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
const failed = results.filter(r => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
