// Headless play-test: drives the real game in Chromium with real mouse
// and keyboard input — title, deploy, move, aim, abilities, enemy turns,
// help, and a full round — asserting state at each step and failing on
// any console error or external network request.
//   node tools/playtest.mjs
import { launchChrome, startServer } from './cdp.mjs';

let passed = 0;
function check(name, cond, extra = '') {
  if (!cond) throw new Error('FAIL: ' + name + ' ' + extra);
  passed += 1;
  console.log('ok -', name);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await startServer(8125);
const page = await launchChrome(9335);
const errors = [];
const external = [];
page.on((msg) => {
  if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(msg.params.exceptionDetails?.exception?.description || 'exception');
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push('console.error');
  }
  if (msg.method === 'Network.requestWillBeSent') {
    const url = msg.params.request.url;
    if (!url.startsWith('http://127.0.0.1') && !url.startsWith('data:')) external.push(url);
  }
});
const ev = (expr) => page.evaluate(expr);
const G = (expr) => ev('(()=>{const G=window.__lanternfall.G;return ' + expr + '})()');

try {
  await page.goto('http://127.0.0.1:8125/');
  check('title screen loads', await G('G.screen') === 'title');
  check('three mission cards are buttons',
    await G('G.buttons.filter(b=>b.id.startsWith("mission")).length') === 3);

  // pick mission 2 card, back to mission 1, then deploy via the button
  const card2 = await G('(()=>{const b=G.buttons.find(b=>b.id==="mission1");return [b.x+b.w/2,b.y+b.h/2]})()');
  await page.clickCanvas(card2[0], card2[1]);
  check('mission card selects', await G('G.missionIdx') === 1);
  const card1 = await G('(()=>{const b=G.buttons.find(b=>b.id==="mission0");return [b.x+b.w/2,b.y+b.h/2]})()');
  await page.clickCanvas(card1[0], card1[1]);
  const start = await G('(()=>{const b=G.buttons.find(b=>b.id==="start");return [b.x+b.w/2,b.y+b.h/2]})()');
  await page.clickCanvas(start[0], start[1]);
  await sleep(400);
  check('battle starts with 5 squad + 5 enemies',
    await G('G.state.units.length') === 10 && await G('G.screen') === 'battle');
  check('turn order ribbon is populated', await G('G.order.length') === 10);
  check('fastest unit (Wisp) acts first',
    await G('G.active.cls') === 'wisp' && await G('G.active.side') === 'player');
  check('movement range computed', await G('G.reach && G.reach.size') > 8);

  // Wisp dash ability (key 2)
  const moveBefore = await G('G.active.moveLeft');
  await page.key('2');
  await sleep(200);
  check('dash adds +4 movement', await G('G.active.moveLeft') === moveBefore + 4);

  // click a reachable tile to move
  const dest = await G('(()=>{for(const n of G.reach.values())'
    + 'if(n.stoppable&&n.cost>=3)return [24+n.x*56+28,92+n.y*56+28,n.x,n.y];return null})()');
  check('found a move destination', !!dest);
  await page.clickCanvas(dest[0], dest[1]);
  await sleep(1600);
  check('unit moved to the clicked tile',
    await G('G.active.x') === dest[2] && await G('G.active.y') === dest[3]);

  // shoot mode + hover preview machinery
  await page.key('f');
  await sleep(150);
  check('shoot mode engages', await G('G.mode') === 'shoot');
  await page.key('Escape');
  check('escape returns to move mode', await G('G.mode') === 'move');

  // help overlay open/close
  await page.key('h');
  await sleep(150);
  check('help opens', await G('G.screen') === 'help');
  await page.key('h');
  await sleep(150);
  check('help closes back to battle', await G('G.screen') === 'battle');

  // end turns until round 2: enemy AI must act and hand control back
  let sawEnemy = false;
  for (let i = 0; i < 40; i++) {
    const state = await G('({round:G.state.round,side:G.active?.side,busy:G.busy,screen:G.screen})');
    if (state.round >= 2) break;
    if (state.side === 'enemy') sawEnemy = true;
    if (state.side === 'player' && !state.busy) await page.key(' ');
    await sleep(700);
  }
  check('enemy AI took activations', sawEnemy);
  check('round advanced to 2', await G('G.state.round') >= 2);
  check('combat log recorded the fight', await G('G.log.length') > 6);
  check('no outcome yet mid-battle', await G('G.outcome') === null);

  // staged victory screen renders its buttons
  await page.goto('http://127.0.0.1:8125/?shot=victory');
  check('victory screen stages', await G('G.screen') === 'end' && await G('G.outcome') === 'victory');
  check('campaign victory offers title/replay',
    await G('G.buttons.map(b=>b.id).join(",")') === 'title,retry');

  check('zero external network requests', external.length === 0, external.join(' '));
  check('zero console/page errors', errors.length === 0, errors.join(' | '));
  console.log('\n' + passed + ' play-test checks passed');
} finally {
  page.close();
  server.kill();
}
