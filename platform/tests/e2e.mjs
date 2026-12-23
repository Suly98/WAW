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
const READY = CIN.ready || KEYS, ALL = READY.length === KEYS.length;
const WALK = k => (k === 'roof' ? 'R' : k === 'amenity' ? 'L1' : (+k.split('-')[0] % 2 === 0 ? { R1: 'A', R2: 'B', L: 'C' } : { R1: 'D', R2: 'E', L: 'F' })[k.split('-')[1]]);
{ const missing = []; for (const k of READY) if (!(await served(`/media/dive/${k}.mp4`)) || !(await served(`/media/dive/${k}.jpg`)) || !(await served(`/media/walk/${WALK(k)}.mp4`)) || !CIN.walks[WALK(k)]) missing.push(k); ok(`Every published residence has its dive, model still and walkthrough (${READY.length} of 26${ALL ? '' : ' published so far'})`, READY.length > 0 && missing.length === 0, missing.join(' ')); }
{ const missing = []; for (const k of READY) if (!(await served(`/media/dive-out/${k}.mp4`)) || !(await served(`/media/walk-out/${WALK(k)}.mp4`))) missing.push(k); ok('Every published residence also has its fly-out films', missing.length === 0, missing.join(' ')); }
ok('Every show residence has a best orbit frame', KEYS.every(k => Number.isInteger(CIN.best[k])));

const browser = await chromium.launch();
const S = (page, f, arg) => page.evaluate(f, arg);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') }).catch(() => {});
const waitFor = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 200 }).then(() => true).catch(() => false);
const stage = page => S(page, () => document.querySelector('[data-testid=showcase]').dataset.stage);
const atStage = (page, s, timeout = 20000) => waitFor(page, s => document.querySelector('[data-testid=showcase]').dataset.stage === s, s, timeout);
async function open(opts = { viewport: { width: 1280, height: 800 } }, opening = false) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(); page.setDefaultTimeout(30000);
  if (!opening) await page.addInitScript(() => sessionStorage.setItem('k1-opening', '1'));   // returning visitor
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE + '/');
  await waitFor(page, () => window.__store?.getState().ready);
  return { page, errors };
}

try {
  /* ---------------- the opening film ---------------- */
  {
    const { page, errors } = await open(undefined, true);
    ok('A first visit opens on the sand film, with the interface out of the way', await waitFor(page, () => { const v = document.querySelector('[data-testid=opening-film]'); return v.classList.contains('on') && v.currentTime > 0.5; }, null, 10000) && !(await page.isVisible('[data-testid=cta-explore]')));
    await sleep(1500); await shot(page, '00-opening');
    ok('The film hands over to the turning tower on the frame it lands on', await waitFor(page, () => !document.querySelector('[data-testid=showcase]').classList.contains('opening') && window.__showcase.pos() < 6, null, 20000));
    await sleep(6000);
    ok('Then the interface arrives over the tower', await page.isVisible('[data-testid=cta-explore]'));
    await page.click('[data-testid=sound]');
    ok('Sound is the visitor\'s choice', (await page.getAttribute('[data-testid=sound]', 'aria-pressed')) === 'true');
    await page.reload(); await sleep(1500);
    ok('The film plays once per visit', !(await page.evaluate(() => document.querySelector('[data-testid=showcase]').classList.contains('opening'))));
    ok('No runtime errors in the opening', errors.length === 0, errors.slice(0, 3).join(' | '));
    await page.context().close();
  }
  const { page, errors } = await open();
  /* ---------------- the sun (once the relit turns are published) ---------------- */
  const LIT = await page.isVisible('[data-testid=sunpath]');
  if (!LIT) console.log('note: no relit orbits published, sun path not tested');
  if (LIT) {
    ok('Every light of the day is served', (await Promise.all(['sunset', 'night'].flatMap(l => ['000', '120', '239'].map(f => served(`/media/orbit-${l}/f${f}.jpg`))))).every(Boolean));
    await S(page, () => window.__showcase.hold(true));
    const lum = () => S(page, () => { const c = document.querySelector('[data-testid=orbit]'), k = document.createElement('canvas'); k.width = 64; k.height = 36; const g = k.getContext('2d'); g.drawImage(c, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (64 * 36 * 3); });
    await sleep(6000); const day = await lum();
    await page.click('[data-testid=light-sunset]'); await sleep(4000); await shot(page, '01a-sunset');
    await page.click('[data-testid=light-night]'); await waitFor(page, () => window.__showcase.sun() === 2, null, 15000); await sleep(1500);
    const night = await lum(); await shot(page, '01b-night');
    ok('The sun path takes the tower into the night', night < day * 0.6, `${day.toFixed(0)} → ${night.toFixed(0)}`);
    await page.click('[data-testid=light-day]'); await waitFor(page, () => window.__showcase.sun() === 0, null, 15000);
    await S(page, () => window.__showcase.hold(false));
  }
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
  {
    const z = () => S(page, () => +/scale\(([\d.]+)\)/.exec(document.querySelector('.world').style.transform)[1]);
    const a = await z(); for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -120); await sleep(1500); const b = await z();
    for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 120); await sleep(1500);
    ok('The wheel moves the camera in on the tower and back', b > a + 0.3 && (await z()) < b - 0.3, `${a} → ${b}`);
  }
  const U = READY.includes('6-R1') ? { key: '6-R1', level: 6, slot: 'R1', type: 'A', flat: 'Flat 01', id: 'K1-0601', area: /67/ } : { key: '7-R1', level: 7, slot: 'R1', type: 'D', flat: 'Flat 04', id: 'K1-0704', area: /57/ };
  await goto(page, U.key); await sleep(500);
  ok('Residences show as zones projected on their floor of the facade', await waitFor(page, k => !!document.querySelector(`[data-testid="zone-${k}"] polygon`), U.key, 8000));
  await page.hover(`[data-testid="zone-${U.key}"] polygon`);
  const card = await page.textContent('[data-testid=zone-card]').catch(() => '');
  ok('The card shows floor, residence, facts and price', new RegExp(String(U.level)).test(card) && card.includes(U.flat) && /bedroom/.test(card), card.replace(/\s+/g, ' ').slice(0, 90));
  await sleep(600); await shot(page, '01-home-hover');
  const labels = await S(page, () => [...document.querySelectorAll('.zone')].map(z => z.getAttribute('aria-label')).join(' | '));
  ok('Even floors show flats 01-03, odd floors 04-06', labels.length > 0 && !/Level [2468] Flat 0[456]/.test(labels) && !/Level [3579] Flat 0[123]/.test(labels), labels.slice(0, 120));

  /* ---------------- turn → dive → model → walkthrough ---------------- */
  if (LIT) { await page.click('[data-testid=light-night]'); await sleep(1500); } await page.hover(`[data-testid="zone-${U.key}"] polygon`);
  await page.click(`[data-testid="zone-${U.key}"] polygon`);
  ok('Choosing a residence turns the tower to it and dives in', ['turn', 'dive', 'model'].includes(await stage(page)) && (await page.getAttribute('[data-testid=dive-video]', 'src')).includes(`/media/dive/${U.key}.mp4`));
  ok('Choosing at night brings the day back before the dive', await S(page, () => window.__showcase.sun()) < 0.01 || await waitFor(page, () => window.__showcase.sun() === 0, null, 3000));
  ok('The dive ends on the furnished model of that residence', await atStage(page, 'model', 25000));
  const ui = await page.textContent('[data-testid=model-ui]');
  ok('The model view shows the facts and the price', ui.includes(U.flat) && U.area.test(ui) && /(SAR|Sold)/.test(ui));
  await sleep(700); await shot(page, '02-model');
  ok('The walkthrough continues by itself from the model', await atStage(page, 'tour', 12000) && (await page.getAttribute('[data-testid=walk-video]', 'src')).includes(`/media/walk/${U.type}.mp4`));
  ok('The walkthrough offers each room', (await page.$$('.tour-chips button')).length >= 2);
  await shot(page, '03-tour');
  await page.click('[data-testid=tour-back]');
  ok('Leaving the rooms flies back out on film, with no cut', (await stage(page)) === 'out' && await waitFor(page, () => !!document.querySelector('[data-testid=walk-out].on'), null, 6000) && await waitFor(page, () => !!document.querySelector('[data-testid=dive-out].on'), null, 15000));
  ok('Back from the walkthrough returns to the tower', await atStage(page, 'home'));
  await S(page, u => window.__showcase.start({ kind: 'unit', level: u.level, slot: u.slot, type: u.type }), U);
  await atStage(page, 'model', 25000);
  await page.click('[data-testid=fav]'); await page.click('[data-testid=cmp]');
  ok('Favourites and compare toggles', await S(page, id => { const s = window.__store.getState(); return s.favorites.includes(id) && s.compare.includes(id); }, U.id));
  await page.click('[data-testid=next-residence]');
  ok('Next residence flies out, turns and dives into another one in the same take', await atStage(page, 'out', 3000) && await atStage(page, 'turn', 15000) && await atStage(page, 'model', 25000) && !(await page.getAttribute('[data-testid=dive-video]', 'src')).includes(`/${U.key}.mp4`));
  await page.click('[data-testid=back]');
  ok('Back returns to the tower', await atStage(page, 'home'));
  ok('The stage never slips inside its frame', await S(page, () => { const e = document.querySelector('[data-testid=showcase]'); return e.scrollLeft === 0 && e.scrollTop === 0; }));

  /* ---------------- roof garden and Level 1 ---------------- */
  if (READY.includes('roof') && READY.includes('amenity')) {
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
  } else console.log('… roof garden and Level 1 films not published yet');

  /* ---------------- residences list, booking table ---------------- */
  await page.click('[data-testid=nav-residences]');
  ok('Residences list shows every published show residence', (await page.$$('.rescard')).length === READY.length);
  await shot(page, '05-residences');
  const L = READY[READY.length - 1];
  await page.click(`[data-testid="res-${L}"]`);
  ok('Opening from the list dives into that residence', await atStage(page, 'model', 25000) && (await page.getAttribute('[data-testid=dive-video]', 'src')).includes(`/media/dive/${L}.mp4`));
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
  await goto(page, U.key); await sleep(400);
  await page.hover(`[data-testid="zone-${U.key}"] polygon`);
  ok('Arabic card', /شقة/.test(await page.textContent('[data-testid=zone-card]').catch(() => '')));
  await shot(page, '07-arabic');
  ok('No runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.context().close();

  /* ---------------- phone / touch ---------------- */
  {
    const { page, errors } = await open({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    ok('No horizontal overflow on phones', await S(page, () => document.documentElement.scrollWidth <= window.innerWidth));
    {   // a finger that lands on the facade, where the zones are, must turn the tower as surely as one beside it
      await goto(page, U.key); await sleep(500);
      const at = await S(page, () => { for (let y = 200; y < 600; y += 20) for (let x = 330; x > 200; x -= 10) if (document.elementFromPoint(x, y)?.closest('.zone')) return { x, y }; return null; });
      await S(page, () => { window.__pc = 0; window.__path = []; document.addEventListener('pointercancel', () => window.__pc++, true); const f = () => { window.__path.push(window.__showcase.pos()); if (window.__path) requestAnimationFrame(f); }; f(); });
      const cdp = await page.context().newCDPSession(page), from = await S(page, () => window.__showcase.pos());
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
      for (let i = 1; i <= 30; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x - i * 6, y: at.y + i }] }); await sleep(16); }
      await sleep(250);
      const r = await S(page, () => ({ pos: window.__showcase.pos(), cancelled: window.__pc, jump: Math.max(...window.__path.slice(1).map((v, i) => Math.abs(v - window.__path[i]))) }));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      ok('A finger on the facade turns the tower all the way, with no jumps', r.cancelled === 0 && r.pos - from > 60 && r.jump < 12, JSON.stringify({ turned: +(r.pos - from).toFixed(1), ...r }));
      await sleep(1500);
    }
    await goto(page, U.key); await sleep(500);
    await page.tap(`[data-testid="zone-${U.key}"] polygon`);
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
