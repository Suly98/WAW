/**
 * End-to-end tests (Playwright, headless Chromium).
 *   npm run build && npm run test:e2e
 * Starts `next start` on PORT (default 3100) unless BASE_URL is given. The scenarios are
 * independent visits and run a few at a time; ONLY=booking,phone runs some of them.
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
const head = async p => { try { return await fetch(BASE + p, { method: 'HEAD' }); } catch { return { ok: false, headers: new Headers() }; } };
const missingOf = async list => (await Promise.all(list.map(async p => ((await head(p)).ok ? null : p)))).filter(Boolean);
if (!(await up())) { server = spawn('npx', ['next', 'start', '-p', String(PORT)], { stdio: 'ignore', detached: true }); for (let i = 0; i < 60 && !(await up()); i++) await sleep(1000); }

const CFG = JSON.parse(readFileSync(path.resolve('src/config/stage.json'), 'utf8')), SPOTS = JSON.parse(readFileSync(path.resolve('src/config/spots.json'), 'utf8'));
const KEYS = ['roof', 'amenity', ...[9, 8, 7, 6, 5, 4, 3, 2].flatMap(l => ['L', 'R1', 'R2'].map(s => `${l}-${s}`))], f3 = f => String(f).padStart(3, '0');
const U = { key: '6-R1', level: 6, slot: 'R1', type: 'A', flat: 'Flat 01', id: 'K1-0601', area: /67/ };

const browser = await chromium.launch(), plain = await chromium.launch({ args: ['--disable-gpu', '--disable-software-rasterizer', '--disable-3d-apis'] });
const S = (page, f, arg) => page.evaluate(f, arg);
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') }).catch(() => {});
const waitFor = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => true).catch(() => false);
const stage = page => S(page, () => document.querySelector('[data-testid=showcase]').dataset.stage);
const atStage = (page, s, timeout = 25000) => waitFor(page, s => document.querySelector('[data-testid=showcase]').dataset.stage === s, s, timeout);
const settled = page => waitFor(page, () => !window.__showcase.changing(), null, 15000);
const goto = (page, key) => S(page, f => { window.__showcase.hold(true); window.__showcase.setPos(f); }, CFG.best[key]);
const visit = (page, key) => S(page, k => window.__store.getState().set({ selected: k }), key);
const DESK = { viewport: { width: 1280, height: 800 } }, PHONE = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true };
async function open(opts = DESK, { opening = false, on = browser } = {}) {
  const ctx = await on.newContext(opts), page = await ctx.newPage(); page.setDefaultTimeout(30000);
  if (!opening) await page.addInitScript(() => sessionStorage.setItem('k1-opening', '1'));   // returning visitor
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE + '/');
  await waitFor(page, () => window.__store?.getState().ready && (document.querySelector('.opening') || window.__showcase.loaded() >= 14));
  return { page, errors, done: async what => { ok(`No runtime errors: ${what}`, errors.length === 0, errors.slice(0, 3).join(' | ')); await ctx.close(); } };
}

const scenarios = {
  async server() {
    const all = await (await fetch(BASE + '/api/units')).json();
    ok('API lists every residence for the booking table (8 floors × 6)', all.count === 48, `count ${all.count}`);
    ok('API returns 404 for an unknown unit', (await fetch(BASE + '/api/units/K1-9999')).status === 404);
    ok('API rejects an invalid lead', (await fetch(BASE + '/api/leads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: '', phone: '1' }) })).status === 422);
    const turn = ['turn', 'turn-s'].flatMap(set => CFG.lights.flatMap(l => Array.from({ length: CFG.frames }, (_, f) => `/media/${set}/${l}/f${f3(f)}.webp`)));
    const gone = await missingOf([...turn, '/media/turn/flow.bin', '/media/turn/zones.json', '/media/opening.mp4', '/media/opening.webp', '/og.jpg', '/icon.svg']);
    ok('The whole turn is served in every light, for computers and phones', gone.length === 0, gone.slice(0, 4).join(' '));
    const films = await missingOf(KEYS.map(k => `/media/enter/${k}.mp4`)); ok('Every residence has its approach film', films.length === 0, films.join(' '));
    const stills = Object.entries(CFG.rooms).flatMap(([k, rs]) => ['', '-s', '-d'].flatMap(x => [`/media/plan/${k}${x}.webp`, ...rs.map(r => `/media/room/${k}-${r}${x}.webp`)])), lost = await missingOf(stills);
    ok('Every residence type has its model and every room, with depth', lost.length === 0, lost.join(' '));
    ok('Every room has its place on the model', Object.entries(CFG.rooms).every(([k, rs]) => rs.every(r => SPOTS[k]?.[r]?.every(v => v > 0 && v < 1))));
    ok('Every show residence has a best view in the turn', KEYS.every(k => Number.isInteger(CFG.best[k])));
    ok('The motion data matches the turn', CFG.flow.sizes.length === CFG.frames && CFG.flow.sizes.reduce((a, b) => a + b, 0) === +(await head('/media/turn/flow.bin')).headers.get('content-length'));
    ok('Media is cached for returning visitors', /immutable/.test((await head('/media/turn/day/f000.webp')).headers.get('cache-control') ?? ''));
    ok('Internal 3D model page responds', (await fetch(BASE + '/model')).ok);
  },
  async opening() {
    const { page, done } = await open(undefined, { opening: true });
    ok('A first visit opens on the sand film, with the interface out of the way', await waitFor(page, () => { const v = document.querySelector('[data-testid=opening-film]'); return v.classList.contains('on') && v.currentTime > 0.5; }, null, 10000) && !(await page.isVisible('[data-testid=cta-explore]')) && !(await page.isVisible('[data-testid=nav-residences]')));
    await sleep(1500); await shot(page, '00-opening');
    ok('The film hands over to the turning tower on the frame it lands on', await waitFor(page, l => !document.querySelector('.opening') && Math.abs(((window.__showcase.pos() - l + 360) % 240) - 120) < 14, CFG.land, 20000));
    await sleep(6000);
    ok('Then the interface arrives over the tower', await page.isVisible('[data-testid=cta-explore]') && await page.isVisible('[data-testid=nav-residences]'));
    await page.click('[data-testid=sound]');
    ok('Sound is the visitor\'s choice', (await page.getAttribute('[data-testid=sound]', 'aria-pressed')) === 'true');
    await page.reload(); await sleep(1500);
    ok('The film plays once per visit', !(await S(page, () => document.querySelector('[data-testid=showcase]').classList.contains('opening'))));
    await done('opening');
  },
  async tower() {
    const { page, done } = await open();
    ok('Home is the 360° tower on one canvas, drawn by the graphics card', await page.isVisible('[data-testid=orbit]') && (await page.$$('canvas')).length === 1 && await S(page, () => window.__showcase.kind()) === 'webgl');
    ok('No floor rail, mini-map, building tour or film buttons', !(await page.$('.rail')) && !(await page.$('.minimap')) && !(await page.$('[data-testid=nav-tour]')) && !(await page.$('[data-testid=nav-film]')));
    await S(page, () => window.__showcase.hold(true)); await S(page, () => window.__showcase.setPos(0)); await sleep(1000);
    const p0 = await S(page, () => window.__showcase.pos());
    await page.mouse.move(700, 100); await page.mouse.down(); for (let k = 1; k <= 8; k++) await page.mouse.move(700 + k * 50, 100); await page.mouse.up(); await sleep(400);
    const p1 = await S(page, () => window.__showcase.pos());
    ok('Dragging turns the tower', Math.abs(p1 - p0) > 10, `${p0.toFixed(1)} → ${p1.toFixed(1)}`);
    ok('A drag that ends on the facade does not open a residence', (await stage(page)) === 'home');
    const z = () => S(page, () => window.__showcase.zoom()), a = await z(); await page.mouse.move(700, 300); for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -120); await sleep(1500); const b = await z(); for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 120); await sleep(1500);
    ok('The wheel moves the camera in on the tower and back', b > a + 0.3 && (await z()) < b - 0.3, `${a.toFixed(2)} → ${b.toFixed(2)}`);
    /* the sun */
    await S(page, () => window.__showcase.setPos(60)); await waitFor(page, () => window.__showcase.loaded() === 240, null, 20000); await sleep(500); const day = await S(page, () => window.__showcase.light());
    await page.click('[data-testid=light-sunset]'); await sleep(3500); await shot(page, '01a-sunset');
    await page.click('[data-testid=light-night]'); await waitFor(page, () => window.__showcase.sun() === 2, null, 15000); await sleep(1500); const night = await S(page, () => window.__showcase.light()); await shot(page, '01b-night');
    ok('The sun path takes the tower into the night', night < day * 0.6, `${day.toFixed(0)} → ${night.toFixed(0)}`);
    await page.click('[data-testid=light-day]'); await waitFor(page, () => window.__showcase.sun() === 0, null, 15000);
    /* residences on the facade */
    await goto(page, U.key);
    ok('Residences show as zones projected on their floor of the facade', await waitFor(page, k => !!document.querySelector(`[data-testid="zone-${k}"] polygon`), U.key, 8000));
    await page.hover(`[data-testid="zone-${U.key}"] polygon`); const card = await page.textContent('[data-testid=zone-card]').catch(() => '');
    ok('The card shows floor, residence, facts and price', card.includes('Level 6') && card.includes(U.flat) && /bedroom/.test(card) && /SAR|Sold/.test(card), card.replace(/\s+/g, ' ').slice(0, 90));
    await sleep(600); await shot(page, '01-home-hover');
    const labels = await S(page, () => [...document.querySelectorAll('.zone')].map(z => z.getAttribute('aria-label')).join(' | '));
    ok('Even floors show flats 01-03, odd floors 04-06', labels.length > 0 && !/Level [2468] Flat 0[456]/.test(labels) && !/Level [3579] Flat 0[123]/.test(labels), labels.slice(0, 120));
    /* the graphics card may be taken away and given back, as phones do */
    await S(page, () => { window.__lose = document.querySelector('[data-testid=orbit]').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__lose.loseContext(); }); await sleep(500); await S(page, () => window.__lose.restoreContext()); await sleep(1500);
    const back = await S(page, () => window.__showcase.light()); ok('The picture comes back after the graphics card was taken away', Math.abs(back - day) < 30, `${day.toFixed(0)} → ${back.toFixed(0)}`);
    await done('tower');
  },
  async journey() {
    const { page, done } = await open();
    await goto(page, U.key); await page.click('[data-testid=light-night]'); await waitFor(page, () => window.__showcase.sun() > 1.5, null, 20000);
    await waitFor(page, k => !!document.querySelector(`[data-testid="zone-${k}"] polygon`), U.key); await page.click(`[data-testid="zone-${U.key}"] polygon`);
    ok('Choosing a residence turns the tower to it and goes in', ['turn', 'dive', 'model'].includes(await stage(page)) && (await page.getAttribute('[data-testid=dive-video]', 'src')).includes(`/media/enter/${U.key}.mp4`));
    ok('Choosing at night brings the day back before the approach', await waitFor(page, () => window.__showcase.sun() === 0, null, 6000));
    ok('The navigation makes way for the film', await waitFor(page, () => getComputedStyle(document.querySelector('.nav')).visibility === 'hidden', null, 3000));
    ok('The facade gives way to the residence as a model', await atStage(page, 'model')); const ui = await page.textContent('[data-testid=model-ui]');
    ok('The model view shows the facts and the price', ui.includes(U.flat) && U.area.test(ui) && /(SAR|Sold)/.test(ui));
    ok('Its rooms are marked on the model', (await page.$$('.spots button')).length === CFG.rooms.A.length);
    await settled(page); await sleep(700); await shot(page, '02-model');
    ok('The visit continues into the rooms by itself', await atStage(page, 'tour', 14000)); await sleep(700); await settled(page); await sleep(500); await shot(page, '03-room');
    ok('The price stays in view in the rooms', /SAR/.test(await page.textContent('.r-top')) || /Sold/.test(await page.textContent('.r-top')));
    ok('One room leads to the next', await waitFor(page, () => window.__showcase.room() === 1, null, 14000));
    await settled(page); await sleep(1500); const line = await S(page, () => [...document.querySelectorAll('.r-foot nav button')].slice(0, 3).map(b => +getComputedStyle(b, '::after').transform.match(/matrix\(([\d.]+)|none/)[1] || (getComputedStyle(b, '::after').transform === 'none' ? 1 : 0)));
    ok('The line under the rooms fills as the visit goes on', line[0] === 1 && line[1] > 0.05 && line[1] < 1 && line[2] === 0, line.join(', ')); await page.click('[data-testid=room-bedroom]'); ok('Any room can be opened directly', await waitFor(page, () => window.__showcase.room() === 2, null, 4000));
    await page.click('[data-testid=hold]'); await settled(page); await sleep(8500); ok('Pausing holds the room', await S(page, () => window.__showcase.room()) === 2); await page.click('[data-testid=hold]');
    ok('After the last room the visit ends on the tower at sunset', await atStage(page, 'end', 30000) && await waitFor(page, () => window.__showcase.sun() === 1, null, 3000));
    await settled(page); await sleep(2200); await shot(page, '04-end');
    ok('That residence is alight on the tower, with a way to reserve it', !!(await page.$(`[data-testid="zone-${U.key}"].on polygon`)) && await page.isVisible('[data-testid=reserve]'));
    await page.click('[data-testid=next-residence]');
    ok('Next residence continues from there into another one', await atStage(page, 'turn', 6000) && await atStage(page, 'model') && !(await page.getAttribute('[data-testid=dive-video]', 'src')).includes(`/${U.key}.mp4`));
    await page.keyboard.press('Escape'); ok('Escape returns to the tower', await atStage(page, 'home'));
    await done('journey');
  },
  async places() {
    const { page, done } = await open(); await S(page, () => window.__showcase.pause(true));
    for (const [key, name, plan] of [['roof', 'The roof garden', 'R'], ['amenity', 'Level 1 (gym and prayer rooms)', 'L1']]) {
      await goto(page, key); await waitFor(page, k => !!document.querySelector(`[data-testid="zone-${k}"] polygon`), key, 6000); await sleep(300);
      await page.click(`[data-testid="zone-${key}"] polygon`, { force: true });
      ok(`${name} has the same approach, model and rooms`, await atStage(page, 'model') && (await page.getAttribute('[data-testid=dive-video]', 'src')).includes(`/enter/${key}.mp4`) && (await page.$$('.spots button')).length === CFG.rooms[plan].length);
      await settled(page); await shot(page, `05-${key}`); await page.click('[data-testid=back]'); ok(`Back from ${key} returns to the tower`, await atStage(page, 'home')); await settled(page);
    }
    await visit(page, '7-R1'); await atStage(page, 'model'); await settled(page); await page.click('[data-testid=spot-bedroom]');
    ok('A room on the model opens that room', await atStage(page, 'tour', 6000) && await S(page, () => window.__showcase.room()) === 2); await settled(page);
    await page.click('[data-testid=tour-back]'); ok('Leaving the rooms returns to the tower through the sand', (await stage(page)) === 'out' && await S(page, () => window.__showcase.changing()) && await atStage(page, 'home'));
    /* changing one's mind in the middle never leaves the visit stuck */
    await visit(page, '9-R1'); await sleep(400); await page.keyboard.press('Escape'); await sleep(300); await visit(page, '2-L'); await atStage(page, 'dive', 8000); await page.keyboard.press('Escape'); await sleep(200); await visit(page, '5-R2');
    ok('Changing one\'s mind midway still arrives at the last choice', await atStage(page, 'model') && /Flat 05/.test(await page.textContent('[data-testid=model-ui]')));
    ok('The stage never slips inside its frame', await S(page, () => { const e = document.querySelector('[data-testid=showcase]'); return e.scrollLeft === 0 && e.scrollTop === 0; }));
    await done('places');
  },
  async booking() {
    const { page, done } = await open(); await S(page, () => window.__showcase.pause(true));
    await page.click('[data-testid=nav-residences]');
    ok('The residences list offers six homes, the roof and Level 1, on every show floor', (await page.$$('.homecard')).length === 8 && (await page.$$('[data-testid^="res-"]')).length === KEYS.length);
    await sleep(700); await shot(page, '06-residences'); await page.click('[data-testid="res-2-L"]');
    ok('Opening from the list goes into that residence', await atStage(page, 'model') && (await page.getAttribute('[data-testid=dive-video]', 'src')).includes('/enter/2-L.mp4')); await settled(page);
    await visit(page, U.key); await waitFor(page, f => document.querySelector('[data-testid=model-ui] h2')?.textContent === f, U.flat); await settled(page); await page.click('[data-testid=fav]'); await page.click('[data-testid=cmp]');
    ok('Favourites and compare toggles', await S(page, id => { const s = window.__store.getState(); return s.favorites.includes(id) && s.compare.includes(id); }, U.id));
    await page.click('[data-testid=nav-fav]'); ok('Favourites lists the saved residence', /Flat 01/.test(await page.textContent('[data-testid=favorites]'))); await page.keyboard.press('Escape');
    ok('Escape closes a sheet and leaves the visit where it was', await waitFor(page, () => !document.querySelector('.sheet'), null, 3000) && (await stage(page)) === 'model');
    await page.click('[data-testid=nav-compare]'); ok('Compare shows it side by side', /67/.test(await page.textContent('[data-testid=compare]'))); await page.click('.sheet .x');
    await page.click('[data-testid=nav-availability]'); await page.selectOption('[data-testid=f-status]', 'all');
    ok('Booking table lists all 48 residences', /48/.test(await page.textContent('[data-testid=count]'))); await sleep(600); await shot(page, '07-booking-table');
    const avail = await S(page, () => window.__store.getState().units.find(u => u.status === 'available' && u.level === 7)); await page.click(`[data-testid=row-${avail.id}]`);
    ok('A row opens the reservation form for that residence', await page.isVisible('[data-testid=booking]') && (await page.inputValue('[data-testid=booking] select')) === avail.id);
    const lum = await S(page, () => { const e = document.querySelector('[data-testid=send]'), c = getComputedStyle(e), L = v => { const [r, g, b] = v.match(/[\d.]+/g).map(n => { n /= 255; return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, a = L(c.color), b = L(c.backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
    ok('The send button is plainly readable', lum > 7, `contrast ${lum.toFixed(1)}:1`);
    await page.click('[data-testid=send]'); ok('Reservation form validates name and phone', await page.isVisible('.err'));
    await page.fill('input[name=name]', 'E2E Test'); await page.fill('input[name=phone]', '+968 7000 0000'); await shot(page, '08-booking'); await page.click('[data-testid=send]');
    ok('Reservation request is accepted', await waitFor(page, () => !!document.querySelector('[data-testid=sent]'), null, 15000));
    const wa = decodeURIComponent(await page.getAttribute('[data-testid=send-whatsapp]', 'href').catch(() => ''));
    ok('Without a sales system the request goes to the sales WhatsApp, already written', wa.startsWith('https://wa.me/96872220255') && wa.includes(avail.id) && wa.includes('E2E Test') && wa.includes('+968 7000 0000'));
    const leads = path.resolve('data/leads.jsonl'); ok('Lead stored for the CRM adapter', existsSync(leads) && readFileSync(leads, 'utf8').includes(avail.id));
    await done('booking');
  },
  async arabic() {
    const { page, done } = await open(); await page.click('[data-testid=lang]');
    ok('Arabic switches the page to right-to-left', await waitFor(page, () => document.documentElement.dir === 'rtl'));
    await goto(page, U.key); await waitFor(page, k => !!document.querySelector(`[data-testid="zone-${k}"] polygon`), U.key); await sleep(400); await page.hover(`[data-testid="zone-${U.key}"] polygon`);
    ok('Arabic card', /شقة/.test(await page.textContent('[data-testid=zone-card]').catch(() => ''))); await sleep(500); await shot(page, '09-arabic');
    ok('Both languages share the project\'s own typeface', await S(page, async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'loaded').length >= 2; }));
    await S(page, () => window.__showcase.pause(true)); await visit(page, '8-L'); await atStage(page, 'model'); const text = await page.textContent('[data-testid=model-ui]');
    ok('Arabic counts are grammatical', text.includes('غرفتا نوم') && text.includes('٣ دورات مياه') && text.includes('شرفتان'), text.slice(0, 120)); await settled(page); await shot(page, '10-arabic-model');
    await done('Arabic');
  },
  async phone() {
    const { page, done } = await open(PHONE); await S(page, () => window.__showcase.pause(true));
    ok('No horizontal overflow on phones', await S(page, () => document.documentElement.scrollWidth <= window.innerWidth));
    ok('Phones take the lighter pictures', await S(page, () => performance.getEntriesByType('resource').some(r => r.name.includes('/turn-s/')) && !performance.getEntriesByType('resource').some(r => /\/turn\/(day|sunset|night)\//.test(r.name))));
    {   // a finger that lands on the facade, where the zones are, must turn the tower as surely as one beside it
      await goto(page, U.key); await sleep(1200);
      const at = await S(page, () => { for (let y = 160; y < 440; y += 10) for (let x = 340; x > 200; x -= 10) if (document.elementFromPoint(x, y)?.closest('.zone')) return { x, y }; return null; });
      await S(page, () => { window.__pc = 0; window.__path = []; document.addEventListener('pointercancel', () => window.__pc++, true); const f = () => { window.__path.push(window.__showcase.pos()); requestAnimationFrame(f); }; f(); });
      const cdp = await page.context().newCDPSession(page), from = await S(page, () => window.__showcase.pos());
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
      for (let i = 1; i <= 30; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x - i * 6, y: at.y + i }] }); await sleep(16); }
      await sleep(400);
      const r = await S(page, () => ({ pos: window.__showcase.pos(), cancelled: window.__pc, jump: Math.max(...window.__path.slice(1).map((v, i) => Math.abs(v - window.__path[i]))) }));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      ok('A finger on the facade turns the tower all the way, with no jumps', r.cancelled === 0 && r.pos - from > 60 && r.jump < 45, JSON.stringify({ turned: +(r.pos - from).toFixed(1), ...r })); await sleep(1500);
    }
    await goto(page, U.key); await waitFor(page, k => !!document.querySelector(`[data-testid="zone-${k}"] polygon`), U.key); await sleep(500); await page.tap(`[data-testid="zone-${U.key}"] polygon`);
    ok('On touch the first tap shows the card with a way in', (await stage(page)) === 'home' && await page.isVisible('[data-testid=zone-enter]')); await sleep(600); await shot(page, '11-phone-card');
    await page.tap('[data-testid=zone-enter]'); ok('Go inside starts the approach on touch', await atStage(page, 'model')); await settled(page); await sleep(500); await shot(page, '12-phone-model');
    const off = await S(page, () => [...document.querySelectorAll('.spots span, .story > *')].filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }).length); ok('Everything about the residence fits the phone', off === 0, `${off} outside`);
    await page.tap('[data-testid=spot-living]'); await atStage(page, 'tour'); await sleep(700); await settled(page); await sleep(500); await shot(page, '13-phone-room');
    await page.tap('[data-testid=tour-back]'); await atStage(page, 'home'); await settled(page); await page.tap('.burger'); ok('The phone menu opens', await waitFor(page, () => getComputedStyle(document.querySelector('.nav nav')).visibility === 'visible', null, 3000)); await page.tap('[data-testid=nav-contact]'); ok('and leads to an enquiry', await page.isVisible('[data-testid=booking]')); await sleep(600); await shot(page, '14-phone-booking');
    await done('phone');
  },
  async careful() {
    { const { page, done } = await open({ ...DESK, reducedMotion: 'reduce' }); await visit(page, U.key); ok('With reduced motion the visit goes straight to the model', await atStage(page, 'model', 8000)); await settled(page); await page.click('[data-testid=start-tour]'); ok('and the rooms open without camera moves', await atStage(page, 'tour', 8000)); await sleep(1500); await shot(page, '15-reduced'); await done('reduced motion'); }
    { const { page, done } = await open(DESK, { on: plain }); ok('Without a graphics card the same visit works in plain pictures', await S(page, () => window.__showcase.kind()) === '2d'); await S(page, () => window.__showcase.pause(true)); await visit(page, U.key); ok('including the residence and its rooms', await atStage(page, 'model') && (await settled(page)) && (await S(page, () => window.__showcase.enterRoom(0)), await atStage(page, 'tour'))); await settled(page); await sleep(500); await shot(page, '16-plain'); await done('no graphics card'); }
  }
};
const names = (process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(scenarios)), queue = [...names], AT_ONCE = +(process.env.AT_ONCE || 3);
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) { const n = queue.shift(), t = Date.now(); try { await scenarios[n](); } catch (e) { ok(`Unexpected failure in "${n}"`, false, e.stack); } console.log(`  (${n}: ${((Date.now() - t) / 1000).toFixed(0)} s)`); } }));

await browser.close(); await plain.close();
if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
const failed = results.filter(r => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`); for (const f of failed) console.log('  ✗ ' + f.name);
process.exit(failed.length ? 1 : 0);
