// node check.mjs [url]  - opens the page in headless Chrome and prints console messages and page errors for 5 seconds
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] ?? 'http://localhost:8000';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chromePath = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium',
].find(p => p && existsSync(p));
if (!chromePath) throw new Error('Google Chrome not found; set CHROME to its path');

const dir = mkdtempSync(join(tmpdir(), 'check-chrome-'));
const args = ['--headless=new', `--user-data-dir=${dir}`, '--remote-debugging-port=0',
  '--no-first-run', '--window-size=1600,900', '--enable-unsafe-swiftshader'];
if (process.getuid?.() === 0) args.push('--no-sandbox'); // Chrome refuses to start as root otherwise
const chrome = spawn(chromePath, [...args, 'about:blank'], { stdio: 'ignore' });
const exited = new Promise(r => chrome.once('exit', r));

let errors = 0;
try {
  const portFile = join(dir, 'DevToolsActivePort');
  let port;
  for (let i = 0; i < 150 && !port; i++) {
    if (existsSync(portFile)) port = readFileSync(portFile, 'utf8').split('\n')[0];
    if (!port) await sleep(100);
  }
  if (!port) throw new Error('Chrome did not start');

  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  const opened = new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', no); });
  const fail = text => { errors++; console.log('[ERROR]', text); };
  ws.addEventListener('message', ({ data }) => {
    const { method, params } = JSON.parse(data);
    if (method === 'Runtime.consoleAPICalled') {
      const text = params.args.map(a => a.value ?? a.description ?? a.type).join(' ');
      params.type === 'error' ? fail(text) : console.log(`[${params.type}]`, text);
    }
    if (method === 'Runtime.exceptionThrown') fail(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    if (method === 'Log.entryAdded') {
      const { level, text, url: from } = params.entry;
      level === 'error' ? fail(`${text} ${from ?? ''}`) : console.log(`[${level}]`, text);
    }
  });
  await opened;
  let id = 0;
  const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));
  send('Runtime.enable'); send('Log.enable'); send('Page.enable');
  send('Page.navigate', { url });
  await sleep(5000);
  send('Browser.close'); // a clean exit also ends Chrome's helper processes
  await Promise.race([exited, sleep(3000)]);
  console.log(`check done: ${errors} errors`);
} finally {
  chrome.kill();
  await Promise.race([exited, sleep(3000)]);
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
  catch { console.log('note: temporary folder left at', dir); }
}
process.exitCode = errors ? 1 : 0;
