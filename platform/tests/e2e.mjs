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
ok('Hero film is served', await served('/media/hero.mp4'));
for (const k of ['A', 'B', 'C', 'D', 'E', 'F', 'R', 'L1']) ok(`Dive film, model image and walkthrough exist for ${k === 'R' ? 'the roof garden' : k === 'L1' ? 'the gym and prayer floor' : 'type ' + k}`, (await served(`/media/dive/${k}.mp4`)) && (await served(`/media/cut/${k}.jpg`)) && (await served(`/media/tours/${k}.mp4`)));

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
  /* ---------------- home: film with facade zones ---------------- */
  ok('Home is the building film, with no live 3D', await page.isVisible('[data-testid=hero-video]') && !(await page.$('canvas')));
  ok('Facade has 3 zones on each floor 2–9, plus roof and amenity floor', (await page.$$('.zone')).length === 26);
  ok('No floor rail, mini-map, building tour or film buttons', !(await page.$('.rail')) && !(await page.$('.minimap')) && !(await page.$('[data-testid=nav-tour]')) && !(await page.$('[data-testid=nav-film]')));
  await page.hover('[data-testid="zone-6-R1"]');
  ok('Moving over the building pauses the film', await waitFor(page, () => document.querySelector('[data-testid=hero-video]').paused, null, 5000));
  const card = await page.textContent('[data-testid=zone-card]');
  ok('The card shows floor, residence, facts and price', /6/.test(card) && /Flat 01/.test(card) && /bedroom/.test(card), card.replace(/\s+/g, ' ').slice(0, 90));
  await sleep(600); await shot(page, '01-home-hover');
  const types = await S(page, () => { const g = k => document.querySelector(`[data-testid="zone-${k}"]`).getAttribute('aria-label'); return [g('2-R1'), g('2-R2'), g('2-L'), g('3-R1'), g('3-R2'), g('3-L'), g('9-L')]; });
  ok('Even floors show flats 01-02 right and 03 left; odd floors 04-05 right and 06 left', /Flat 01/.test(types[0]) && /Flat 02/.test(types[1]) && /Flat 03/.test(types[2]) && /Flat 04/.test(types[3]) && /Flat 05/.test(types[4]) && /Flat 06/.test(types[5]) && /Flat 06/.test(types[6]), types.join(' | '));

  /* ---------------- dive → model → walkthrough ---------------- */
  await page.click('[data-testid="zone-6-R1"]');
  ok('Choosing a residence starts the dive', (await stage(page)) === 'dive' && /\/media\/dive\/A\.mp4$/.test(await page.getAttribute('[data-testid=dive-video]', 'src')));
  ok('The dive ends on the furnished model of that residence', await atStage(page, 'model') && /\/media\/cut\/A\.jpg$/.test(await page.getAttribute('[data-testid=cutaway]', 'src')));
  const ui = await page.textContent('[data-testid=model-ui]');
  ok('The model view shows the facts and the price', /Flat 01/.test(ui) && /67/.test(ui) && /(SAR|Sold)/.test(ui));
  await sleep(700); await shot(page, '02-model');
  ok('The walkthrough starts by itself after the dive', await atStage(page, 'tour', 12000) && /\/media\/tours\/A\.mp4$/.test(await page.getAttribute('[data-testid=tour-video]', 'src')));
  ok('The walkthrough offers each room', (await page.$$('.tour-chips button')).length >= 5);
  await shot(page, '03-tour');
  await page.click('[data-testid=tour-back]');
  ok('Back from the walkthrough returns to the model', await atStage(page, 'model'));
  await page.click('[data-testid=fav]'); await page.click('[data-testid=cmp]');
  ok('Favourites and compare toggles', await S(page, () => { const s = window.__store.getState(); return s.favorites.includes('K1-0601') && s.compare.includes('K1-0601'); }));
  await page.click('[data-testid=back]');
  ok('Back returns to the building', await atStage(page, 'home'));

  /* ---------------- roof garden ---------------- */
  await sleep(1300);
  { const bb = await (await page.$('[data-testid="zone-roof"]')).boundingBox(); await page.mouse.click(bb.x + bb.width * 0.55, bb.y + bb.height * 0.88); }
  ok('The roof garden has the same dive and model', await atStage(page, 'model') && /\/media\/cut\/R\.jpg$/.test(await page.getAttribute('[data-testid=cutaway]', 'src')));
  await sleep(700); await shot(page, '04-roof');
  await page.click('[data-testid=back]'); await atStage(page, 'home');

  await sleep(1300); await page.click('[data-testid="zone-amenity"]');
  ok('Level 1 (gym and prayer rooms) has the same dive and model', await atStage(page, 'model') && /\/media\/cut\/L1\.jpg$/.test(await page.getAttribute('[data-testid=cutaway]', 'src')));
  await sleep(700); await shot(page, '04b-amenity');
  await page.click('[data-testid=back]'); await atStage(page, 'home');

  /* ---------------- residences list, booking table ---------------- */
  await page.click('[data-testid=nav-residences]');
  ok('Residences list shows the 24 show residences, the roof and the amenity floor', (await page.$$('.rescard')).length === 26);
  await shot(page, '05-residences');
  await page.click('[data-testid="res-3-L"]');
  ok('Opening from the list dives into that residence', await atStage(page, 'model') && /\/media\/cut\/F\.jpg$/.test(await page.getAttribute('[data-testid=cutaway]', 'src')));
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
  await page.hover('[data-testid="zone-5-R2"]');
  ok('Arabic card', /شقة/.test(await page.textContent('[data-testid=zone-card]')));
  await shot(page, '07-arabic');
  ok('No runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.context().close();

  /* ---------------- phone / touch ---------------- */
  {
    const { page, errors } = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    ok('No horizontal overflow on phones', await S(page, () => document.documentElement.scrollWidth <= window.innerWidth));
    await page.tap('[data-testid="zone-4-L"]');
    ok('On touch the first tap shows the card with an Enter button', (await stage(page)) === 'home' && await page.isVisible('[data-testid=zone-enter]'));
    await sleep(600); await shot(page, '08-phone-card');
    await page.tap('[data-testid=zone-enter]');
    ok('Enter starts the dive on touch', await atStage(page, 'model'));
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
