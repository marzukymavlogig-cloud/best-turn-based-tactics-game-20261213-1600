// Minimal Chrome DevTools Protocol client for screenshots + play-tests.
// Uses the Playwright-cached Chromium if present, else google-chrome.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CANDIDATES = [
  process.env.CHROME,
  join(process.env.HOME, '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'),
  'google-chrome',
  'chromium',
].filter(Boolean);

export async function launchChrome(port = 9333) {
  const bin = CANDIDATES.find((c) => c.includes('/') ? existsSync(c) : true);
  const profile = mkdtempSync(join(tmpdir(), 'lanternfall-chrome-'));
  const proc = spawn(bin, [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + profile,
    '--window-size=1320,820',
    'about:blank',
  ], { stdio: 'ignore' });
  let version = null;
  for (let i = 0; i < 60 && !version; i++) {
    try {
      const res = await fetch('http://127.0.0.1:' + port + '/json/version');
      if (res.ok) version = await res.json();
    } catch { /* not up yet */ }
    if (!version) await new Promise((r) => setTimeout(r, 250));
  }
  if (!version) { proc.kill(); throw new Error('chrome did not start'); }
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let nextId = 1;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method) {
      for (const fn of listeners) fn(msg);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = {
    proc,
    on: (fn) => listeners.push(fn),
    send: (method, params) => send(method, params, sessionId),
    async evaluate(expression) {
      const r = await send('Runtime.evaluate', {
        expression, awaitPromise: true, returnByValue: true,
      }, sessionId);
      if (r.exceptionDetails) {
        throw new Error('evaluate failed: '
          + (r.exceptionDetails.exception?.description || JSON.stringify(r.exceptionDetails)));
      }
      return r.result.value;
    },
    async goto(url) {
      await send('Page.enable', {}, sessionId);
      await send('Runtime.enable', {}, sessionId);
      await send('Network.enable', {}, sessionId);
      await send('Emulation.setDeviceMetricsOverride', {
        width: 1320, height: 820, deviceScaleFactor: 1, mobile: false,
      }, sessionId);
      await send('Page.navigate', { url }, sessionId);
      await new Promise((r) => setTimeout(r, 900));
    },
    async clickCanvas(x, y) {
      const rect = await page.evaluate(
        '(()=>{const r=document.getElementById("game").getBoundingClientRect();'
        + 'return {left:r.left,top:r.top,width:r.width,height:r.height}})()',
      );
      const cx = rect.left + x * (rect.width / 1280);
      const cy = rect.top + y * (rect.height / 720);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy }, sessionId);
      await send('Input.dispatchMouseEvent', {
        type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1,
      }, sessionId);
      await send('Input.dispatchMouseEvent', {
        type: 'mouseReleased', x: cx, y: cy, button: 'left', clickCount: 1,
      }, sessionId);
    },
    async key(k) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k }, sessionId);
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k }, sessionId);
    },
    close() { try { ws.close(); } catch { /* done */ } proc.kill(); },
  };
  return page;
}

export async function startServer(port = 8123) {
  const proc = spawn('node', ['serve.ts', String(port)], {
    cwd: new URL('..', import.meta.url).pathname,
    stdio: 'ignore',
  });
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch('http://127.0.0.1:' + port + '/');
      if (res.ok) return proc;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  proc.kill();
  throw new Error('serve.ts did not start');
}
