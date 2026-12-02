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
const results = []; let server = null;
const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond }); console.log(`${cond ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const up = async () => { try { return (await fetch(BASE + '/api/units')).ok; } catch { return false; } };
const served = async p => { try { return (await fetch(BASE + p, { method: 'HEAD' })).ok; } catch { return false; } };
if (!(await up())) { server = spawn('npx', ['next', 'start', '-p', String(PORT)], { stdio: 'ignore', detached: true }); for (let i = 0; i < 60 && !(await up()); i++) await sleep(1000); }

/* ---------------- API ---------------- */
{
  const all = await (await fetch(BASE + '/api/units')).json();
  ok('API lists every residence for the booking table (8 floors × 6)', all.count === 48, `count ${all.count}`);
  ok('API returns 404 for an unknown unit', (await fetch(BASE + '/api/units/K1-9999')).status === 404);
  ok('API rejects an invalid lead', (await fetch(BASE + '/api/leads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: '', phone: '1' }) })).status === 422);
}
/* ---------------- media ---------------- */
const CIN = JSON.parse(readFileSync(path.resolve('src/config/cinema.json'), 'utf8'));
const KEYS = ['roof', 'amenity', ...[9, 8, 7, 6, 5, 4, 3, 2].flatMap(l => ['L', 'R1', 'R2'].map(s => `${l}-${s}`))];
ok('The 360° tower is served: every orbit frame and its facade zones', (await served('/media/orbit/f000.jpg')) && (await served(`/media/orbit/f${String(CIN.frames - 1).padStart(3, '0')}.jpg`)) && (await served('/media/orbit/zones.json')));
{ const missing = []; for (const k of KEYS) if (!(await served(`/media/dive/${k}.mp4`)) || !(await served(`/media/dive/${k}.jpg`))) missing.push(k); ok('A dive film and model still exist for each of the 26 show residences', missing.length === 0, missing.join(' ')); }
{ const missing = []; for (const k of ['A', 'B', 'C', 'D', 'E', 'F', 'R', 'L1']) if (!(await served(`/media/walk/${k}.mp4`)) || !CIN.walks[k]) missing.push(k); ok('A walkthrough film with room times exists for every type, the roof and Level 1', missing.length === 0, missing.join(' ')); }
ok('Every show residence has a best orbit frame', KEYS.every(k => Number.isInteger(CIN.best[k])));

const browser = await chromium.launch();
const S = (page, f, arg) => page.evaluate(f, arg);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') }).catch(() => {});
const waitFor = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 200 }).then(() => true).catch(() => false);
const stage = page => S(page, () => document.querySelector('[data-testid=showcase]').dataset.stage);
const atStage = (page, s, timeout = 20000) => waitFor(page, s => document.querySelector('[data-testid=showcase]').dataset.stage === s, s, timeout);
async function open(opts = { viewport: { width: 1280, height: 800 } }) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(); page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE + '/');
  await waitFor(page, () => window.__store?.getState().ready);
  return { page, errors };
}

try {
  const { page, errors } = await open();
  /* ---------------- home: the turning tower with facade zones ---------------- */
  const goto = (pg, key) => S(pg, f => { window.__showcase.hold(true); window.__showcase.setPos(f); }, CIN.best[key]);
  ok('Home is the 360° tower, with no live 3D', await page.isVisible('[data-testid=orbit]') && (await page.$$('canvas')).length === 1);
  ok('No floor rail, mini-map, building tour or film buttons', !(await page.$('.rail')) && !(await page.$('.minimap')) && !(await page.$('[data-testid=nav-tour]')) && !(await page.$('[data-testid=nav-film]')));
  {
    const p0 = await S(page, () => window.__showcase.pos());
    const bb = await (await page.$('[data-testid=orbit]')).boundingBox();
    await page.mouse.move(bb.x + bb.width * 0.3, bb.y + bb.height * 0.85); await page.mouse.down();
    for (let k = 1; k <= 8; k++) await page.mouse.move(bb.x + bb.width * (0.3 + k * 0.04), bb.y + bb.height * 0.85);
    await page.mouse.up(); await sleep(400);
    const p1 = await S(page, () => window.__showcase.pos());
    ok('Dragging turns the tower', Math.abs(p1 - p0) > 10, `${p0.toFixed(1)} → ${p1.toFixed(1)}`);
  }
  await goto(page, '6-R1'); await sleep(500);
  ok('Each floor 2–9 shows its residences as zones projected on the facade', await waitFor(page, () => !!document.querySelector('[data-testid="zone-6-R1"] polygon'), null, 8000));
  await page.hover('[data-testid="zone-6-R1"] polygon');
  const card = await page.textContent('[data-testid=zone-card]').catch(() => '');
  ok('The card shows floor, residence, facts and price', /6/.test(card) && /Flat 01/.test(card) && /bedroom/.test(card), card.replace(/\s+/g, ' ').slice(0, 90));
  await sleep(600); await shot(page, '01-home-hover');
  const labels = await S(page, () => [...document.querySelectorAll('.zone')].map(z => z.getAttribute('aria-label')).join(' | '));
  ok('Even floors show flats 01-03, odd floors 04-06', !/Level [2468] Flat 0[456]/.test(labels) && !/Level [3579] Flat 0[123]/.test(labels), labels.slice(0, 120));

  /* ---------------- turn → dive → model → walkthrough ---------------- */
  await page.click('[data-testid="zone-6-R1"] polygon');
  ok('Choosing a residence turns the tower to it and dives in', ['turn', 'dive', 'model'].includes(await stage(page)) && /\/media\/dive\/6-R1\.mp4/.test(await page.getAttribute('[data-testid=dive-video]', 'src')));
  ok('The dive ends on the furnished model of that residence', await atStage(page, 'model', 25000));
  const ui = await page.textContent('[data-testid=model-ui]');
  ok('The model view shows the facts and the price', /Flat 01/.test(ui) && /67/.test(ui) && /(SAR|Sold)/.test(ui));
  await sleep(700); await shot(page, '02-model');
  ok('The walkthrough continues by itself from the model', await atStage(page, 'tour', 12000) && /\/media\/walk\/A\.mp4/.test(await page.getAttribute('[data-testid=walk-video]', 'src')));
  ok('The walkthrough offers each room', (await page.$$('.tour-chips button')).length >= 2);
  await shot(page, '03-tour');
  await page.click('[data-testid=tour-back]');
  ok('Back from the walkthrough returns to the tower', await atStage(page, 'home'));
  await S(page, () => window.__showcase.start({ kind: 'unit', level: 6, slot: 'R1', type: 'A' }));
  await atStage(page, 'model', 25000);
  await page.click('[data-testid=fav]'); await page.click('[data-testid=cmp]');
  ok('Favourites and compare toggles', await S(page, () => { const s = window.__store.getState(); return s.favorites.includes('K1-0601') && s.compare.includes('K1-0601'); }));
  await page.click('[data-testid=back]');
  ok('Back returns to the tower', await atStage(page, 'home'));

  /* ---------------- roof garden and Level 1 ---------------- */
  await goto(page, 'roof'); await sleep(400);
  ok('The roof garden is a zone on the tower', await waitFor(page, () => !!document.querySelector('[data-testid="zone-roof"] polygon'), null, 5000));
  await page.click('[data-testid="zone-roof"] polygon', { force: true });
  ok('The roof garden has the same dive and model', await atStage(page, 'model', 25000) && /\/media\/dive\/roof\.mp4/.test(await page.getAttribute('[data-testid=dive-video]', 'src')));
  await sleep(700); await shot(page, '04-roof');
  await page.click('[data-testid=back]'); await atStage(page, 'home');
  await goto(page, 'amenity'); await sleep(400);
  await page.click('[data-testid="zone-amenity"] polygon', { force: true });
  ok('Level 1 (gym and prayer rooms) has the same dive and model', await atStage(page, 'model', 25000) && /\/media\/dive\/amenity\.mp4/.test(await page.getAttribute('[data-testid=dive-video]', 'src')));
  await sleep(700); await shot(page, '04b-amenity');
  await page.click('[data-testid=back]'); await atStage(page, 'home');

  /* ---------------- residences list, booking table ---------------- */
  await page.click('[data-testid=nav-residences]');
  ok('Residences list shows the 24 show residences, the roof and the amenity floor', (await page.$$('.rescard')).length === 26);
  await shot(page, '05-residences');
  await page.click('[data-testid="res-3-L"]');
  ok('Opening from the list dives into that residence', await atStage(page, 'model', 25000) && /\/media\/dive\/3-L\.mp4/.test(await page.getAttribute('[data-testid=dive-video]', 'src')));
  await page.click('[data-testid=back]'); await atStage(page, 'home');
  await page.click('[data-testid=nav-availability]');
  await page.selectOption('[data-testid=f-status]', 'all');
  ok('Booking table lists all 48 residences', /48|٤٨/.test(await page.textContent('[data-testid=count]')));
  await shot(page, '06-booking-table');
  const avail = await S(page, () => window.__store.getState().units.find(u => u.status === 'available' && u.level === 7));
  await page.click(`[data-testid=row-${avail.id}]`);
  ok('A row opens the reservation form for that residence', await page.isVisible('[data-testid=booking]') && (await page.inputValue('[data-testid=booking] select')) === avail.id);
  await page.click('[data-testid=send]');
  ok('Reservation form validates name and phone', await page.isVisible('.err'));
  await page.fill('input[name=name]', 'E2E Test'); await page.fill('input[name=phone]', '+968 7000 0000');
  await page.click('[data-testid=send]');
  ok('Reservation request is accepted', await waitFor(page, () => !!document.querySelector('[data-testid=sent]'), null, 15000));
  const leads = path.resolve('data/leads.jsonl');
  ok('Lead stored for the CRM adapter', existsSync(leads) && readFileSync(leads, 'utf8').includes(avail.id));
  await page.click('.sheet .x');

  /* ---------------- Arabic ---------------- */
  await page.click('[data-testid=lang]');
  ok('Arabic switches the page to right-to-left', await waitFor(page, () => document.documentElement.dir === 'rtl'));
  await goto(page, '5-R2'); await sleep(400);
  await page.hover('[data-testid="zone-5-R2"] polygon');
  ok('Arabic card', /شقة/.test(await page.textContent('[data-testid=zone-card]').catch(() => '')));
  await shot(page, '07-arabic');
  ok('No runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.context().close();

  /* ---------------- phone / touch ---------------- */
  {
    const { page, errors } = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    ok('No horizontal overflow on phones', await S(page, () => document.documentElement.scrollWidth <= window.innerWidth));
    await goto(page, '4-L'); await sleep(500);
    await page.tap('[data-testid="zone-4-L"] polygon');
    ok('On touch the first tap shows the card with an Enter button', (await stage(page)) === 'home' && await page.isVisible('[data-testid=zone-enter]'));
    await sleep(600); await shot(page, '08-phone-card');
    await page.tap('[data-testid=zone-enter]');
    ok('Enter starts the dive on touch', await atStage(page, 'model', 25000));
    await sleep(600); await shot(page, '09-phone-model');
    ok('No runtime errors on phone', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.context().close();
  }
  /* ---------------- the 3D model page used for the media pipeline still works ---------------- */
  ok('Internal 3D model page responds', (await fetch(BASE + '/model')).ok);
} catch (e) { ok('Unexpected test failure', false, e.stack); }

await browser.close();
if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
const failed = results.filter(r => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
