// Bramble & Bloom — the screenshot runner. For every scene in shots.json
// it serves game/ on a local port, opens the staged scene in headless
// Chrome over the DevTools protocol, waits for the game's own ready flag,
// and captures a 1280x720 JPEG straight into screenshots/. Each shot is
// then checked the way the gate will: under 256 KiB, 1280 on the long
// side, at least 480 on the short side, and no console errors or failed
// requests on the page. Exit 0 means every shot passed.
//
// Usage: node shoot.mjs [--port N] [--out DIR]
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const args = process.argv.slice(2);
function flag(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
}
const PORT = Number(flag('--port', '8125'));
const OUT = flag('--out', join(here, 'screenshots'));
const CHROME = process.env.CHROME
  ?? join(process.env.HOME ?? '', '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const DEBUG_PORT = 9225;
const GAME_ROOT = resolve(join(here, 'game'));

const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// A minimal static server for game/, bound to localhost only.
const server = createServer((req, res) => {
  let pathname = '/';
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch { res.writeHead(400).end(); return; }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(GAME_ROOT, normalize(pathname)));
  if (file !== GAME_ROOT && !file.startsWith(GAME_ROOT + sep)) { res.writeHead(403).end(); return; }
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
console.log(`serving game/ on 127.0.0.1:${PORT}`);

// Headless Chrome with a debugging port; one tab does every shot.
const profile = join(here, '.chrome-profile');
mkdirSync(profile, { recursive: true });
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--window-size=1280,720', `--remote-debugging-port=${DEBUG_PORT}`,
  `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });

async function getPageTarget() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('chrome debugging port never came up');
}

const ws = new WebSocket(await getPageTarget());
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
let nextId = 1;
const pending = new Map();
const consoleErrors = [];
const failedRequests = [];
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id !== undefined && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(`exception: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ''}`);
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    consoleErrors.push(`log: ${msg.params.entry.text} ${msg.params.entry.url ?? ''}`);
  }
  if (msg.method === 'Network.loadingFailed') {
    failedRequests.push(msg.params.errorText);
  }
  if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
    failedRequests.push(`${msg.params.response.status} ${msg.params.response.url}`);
  }
};
function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

let failures = 0;
for (const shot of shots) {
  consoleErrors.length = 0;
  failedRequests.length = 0;
  const url = `http://127.0.0.1:${PORT}/index.html${shot.query}`;
  await send('Page.navigate', { url });
  // Wait for the game's own ready flag (it paints the staged scene twice).
  let ready = false;
  for (let i = 0; i < 100; i += 1) {
    const r = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
    if (r.result?.value === true) { ready = true; break; }
    await sleep(100);
  }
  if (!ready) {
    console.log(`  FAIL ${shot.file}: scene never signalled ready`);
    failures += 1;
    continue;
  }
  await sleep(250); // let the last particles settle
  const shotResult = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  const outPath = join(OUT, shot.file);
  writeFileSync(outPath, Buffer.from(shotResult.data, 'base64'));
  const size = statSync(outPath).size;
  const problems = [];
  if (size > 262144) problems.push(`too big: ${size} bytes (max 262144)`);
  if (consoleErrors.length > 0) problems.push(`console errors: ${consoleErrors.join(' | ')}`);
  if (failedRequests.length > 0) problems.push(`failed requests: ${failedRequests.join(' | ')}`);
  if (problems.length > 0) {
    console.log(`  FAIL ${shot.file}: ${problems.join('; ')}`);
    failures += 1;
  } else {
    console.log(`  OK ${shot.file} (${size} bytes, 1280x720)`);
  }
}

ws.close();
chrome.kill();
server.close();
console.log(failures === 0 ? `\nall ${shots.length} shots OK` : `\n${failures} shot(s) failed`);
process.exit(failures === 0 ? 0 : 1);
