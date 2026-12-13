// Take the four entry screenshots from the real game in Chromium.
//   node tools/shots.mjs
// Each ?shot= preset stages a reachable game state (game/src/shots.js);
// the canvas itself is captured as JPEG, 1280x720, under the 256 KiB cap.
import { writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { launchChrome, startServer } from './cdp.mjs';

const SHOTS = [
  ['battle', '1-battle.jpg'], // cover: grid, move range, shot preview, turn order
  ['title', '2-title.jpg'],
  ['combat', '3-grenade.jpg'],
  ['victory', '4-victory.jpg'],
];

const server = await startServer(8124);
const page = await launchChrome(9334);
const errors = [];
page.on((msg) => {
  if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(msg.params.exceptionDetails?.exception?.description || 'exception');
  }
});
try {
  for (const [name, file] of SHOTS) {
    await page.goto('http://127.0.0.1:8124/?shot=' + name);
    await new Promise((r) => setTimeout(r, 700));
    const dataUrl = await page.evaluate(
      'document.getElementById("game").toDataURL("image/jpeg", 0.88)',
    );
    const bytes = Buffer.from(dataUrl.split(',')[1], 'base64');
    const path = join(new URL('..', import.meta.url).pathname, 'screenshots', file);
    writeFileSync(path, bytes);
    console.log(file, statSync(path).size, 'bytes');
    if (bytes.length > 262144) throw new Error(file + ' over 256 KiB cap');
  }
} finally {
  page.close();
  server.kill();
}
if (errors.length) { console.error('page errors:', errors); process.exit(1); }
console.log('4 screenshots written, no page errors');
