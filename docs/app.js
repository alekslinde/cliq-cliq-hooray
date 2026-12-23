import * as P from './protocol.js';
const { CMD } = P;
const $ = (id) => document.getElementById(id);
const LEDS = ['Top', 'Middle', 'Bottom'];
// Pattern numbers for top, middle and bottom, plus a brightness level out of 31.
const LOOKS = [['Steady', [0, 0, 0], 19], ['Daytime', [4, 4, 4], 31], ['Calm', [1, 1, 1], 15], ['Hooray', [2, 3, 4], 31]];
let device, tx, config = null, old = false, demo = true, afterReset = false, queue = Promise.resolve();
// `mode` is what the light last confirmed; `draft` is what the screen shows.
let mode = null, draft = null, current = 0, which = 'all', edits = 0, history = [];
const waiting = {};
const say = (t) => { $('msg').textContent = t; };
const log = (t) => { $('log').textContent += t + '\n'; $('log').scrollTop = 1e9; };
const className = (pattern) => (P.PATTERNS[pattern] || 'Constant').toLowerCase();
const press = (id, value) => $(id).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(value)));

$('pattern').innerHTML = P.PATTERNS.map((n, v) => `<button data-v="${v}">${n}</button>`).join('');
$('looks').innerHTML = LOOKS.map(([n, ps], i) => `<button data-v="${i}">${n}<small>${new Set(ps).size > 1 ? 'A bit of each' : P.PATTERNS[ps[0]]}</small></button>`).join('');

function send(cmd, payload = [], reply = true) {
  const job = queue.then(async () => {
    const f = P.frame(cmd, payload);
    let timer;
    const answer = reply ? new Promise((ok, no) => {
      waiting[cmd] = { ok, no };
      timer = setTimeout(() => no(Error('The light did not answer')), 4000);
    }) : null;
    answer?.catch(() => {});
    log('→ ' + P.hex(f));
    try {
      await (tx.properties.write ? tx.writeValueWithResponse(f) : tx.writeValueWithoutResponse(f));
      return await answer;
    } finally { clearTimeout(timer); delete waiting[cmd]; }
  });
  queue = job.catch(() => {});
  return job;
}

function receive(bytes) {
  const m = P.parse(bytes);
  if (!m) return;
  if (m.cmd === CMD.STATUS) {
    $('battery').textContent = m.payload[0] + '%';
    if (config && !waiting[CMD.SET]) {
      config[3] = (config[3] & ~1) | (m.payload[1] & 1);
      draw();
    }
    if (m.payload[3] === 1) say('Movement detected (theft alert)');
    return;
  }
  log('← ' + P.hex(bytes));
  waiting[m.cmd]?.ok(m.payload);
}

async function readConfig() {
  const p = await send(CMD.GET);
  if (p.length < 4) throw Error('Unexpected settings reply');
  config = p.slice(0, 4);
  draw();
}
async function setConfig(next) {
  try { await send(CMD.SET, next); await readConfig(); } catch (e) { draw(); throw e; }
}
const setFlag = (bit, on) => setConfig([config[0], config[1], config[2], on ? config[3] | bit : config[3] & ~bit]);

async function fetchMode(n) {
  const p = await send(CMD.GET_MODE, [n]);
  if (p.length < 8) throw Error('Unexpected mode reply. This may be a Farina front light, which is not supported yet.');
  return p.slice(0, 8);
}
function show(bytes) {
  mode = bytes;
  current = bytes[0];
  draft = P.decodeMode(bytes, old);
  draw();
}
async function openMode(n) {
  const ticket = ++edits;
  const bytes = await fetchMode(n);
  if (ticket !== edits) return;
  history = [];
  show(bytes);
}
// Send the draft, then trust only what the light reads back. A newer edit wins over an older reply.
async function commit(remember = true) {
  const ticket = ++edits, before = mode, bytes = P.encodeMode(draft, old);
  if (remember) history.push(before);
  mode = bytes;
  draw();
  try {
    await send(CMD.SET_MODE, bytes);
    const now = await fetchMode(bytes[0]);
    if (ticket !== edits) return;
    show(now);
    say(P.hex(now) === P.hex(bytes) ? (demo ? 'Looking good' : 'Saved') : 'The light kept some of its own settings');
  } catch (e) {
    if (ticket === edits && config) { if (remember) history.pop(); show(before); }
    throw e;
  }
}

const picked = () => (which === 'all' ? draft.leds : [draft.leds[which]]);
function draw() {
  if (!config || !draft) return;
  const on = !!(config[3] & P.FLAG.light), leds = picked();
  draft.leds.forEach((l, i) => {
    const el = $('led' + i), level = old ? draft.brightness / 100 : l.level / 31;
    el.className = 'led ' + (on ? className(l.pattern) : 'off');
    el.style.setProperty('--level', 0.3 + 0.7 * level);
    el.setAttribute('aria-pressed', which === i);
    el.setAttribute('aria-label', `${LEDS[i]} LED: ${P.PATTERNS[l.pattern] || 'unknown pattern'}`);
  });
  $('power').setAttribute('aria-pressed', on);
  $('power').textContent = on ? 'Light is on' : 'Light is off';
  $('undo').disabled = !history.length;
  press('mode', current);
  press('which', which);
  press('fw', old ? 'old' : 'new');
  const same = leds.every((l) => l.pattern === leds[0].pattern);
  press('pattern', same ? leds[0].pattern : null);
  $('mixed').hidden = same;
  $('pattern').querySelector('[data-v="5"]').hidden = old;
  const b = $('bright');
  b.min = old ? 0 : 2;
  b.max = old ? 100 : 31;
  b.value = old ? draft.brightness : Math.max(...leds.map((l) => l.level));
  b.disabled = !old && leds.every((l) => l.pattern === 5);
  $('brightOut').textContent = b.disabled ? 'Off' : Math.round((b.value / b.max) * 100) + '%';
  $('brake').checked = draft.brake;
  $('sync').checked = draft.sync;
  $('brakeNew').hidden = old || !draft.brake;
  for (const k of ['sensitivity', 'duration', 'brakeBrightness', 'brakePattern']) press(k, draft[k]);
  $('eco').checked = !!(config[3] & P.FLAG.eco);
  $('sleep').checked = !!(config[3] & P.FLAG.sleep);
  $('eco').disabled = $('sleep').disabled = old;
  $('theft').checked = config[2] === 1;
  const paired = P.isPaired(config);
  $('paired').textContent = paired ? 'Yes' : 'No';
  $('unpair').disabled = !paired;
}

async function begin(name) {
  config = mode = draft = null;
  edits++;
  history = [];
  which = 'all';
  await readConfig();
  const bytes = await fetchMode(0);
  old = P.looksOld(bytes);
  show(bytes);
  $('lightname').textContent = name;
  const needsBluefy = ios && !navigator.bluetooth;
  $('connect').hidden = !demo || needsBluefy;
  $('bluefy').hidden = !demo || !needsBluefy;
  for (const id of ['power', 'disconnect', 'batteryRow', 'own']) $(id).hidden = demo;
  $('copylink').hidden = !demo || !!navigator.bluetooth;
  $('hint').textContent = !demo ? 'Changes save to the light straight away.' : navigator.bluetooth ? 'Try it out, then connect your light to use it for real.' : why;
}

// Until a real light is connected, the controls work on a pretend one.
async function pretend(message) {
  demo = true;
  Object.values(waiting).forEach((w) => w.no(Error(message)));
  let c = [0xff, 0xff, 0, 1];
  const modes = [[2, 1, 2], [0, 0, 0], [3, 4, 3], [5, 1, 5]].map((ps, i) => [i, 0, 1, 0x05, 0, ...ps.map((x) => (24 << 3) | x)]);
  await queue;
  tx = { properties: { write: true }, async writeValueWithResponse(f) {
    const { cmd, payload: d } = P.parse(f);
    if (cmd === CMD.SET) c = d;
    if (cmd === CMD.SET_MODE) modes[d[0]] = d;
    setTimeout(() => receive(P.frame(cmd, cmd === CMD.GET || cmd === CMD.SET ? c : modes[d[0]])));
  } };
  await begin('Not connected');
  $('connect').disabled = false;
  say(message);
}

function disconnected() {
  if (demo) return;
  const message = afterReset ? 'Reset done. Switch the light on once with its button, then connect again.' : 'Disconnected';
  afterReset = false;
  pretend(message);
}
function hooray() {
  for (let i = 0; i < 14; i++) {
    const bit = document.createElement('i');
    bit.className = 'confetti';
    bit.style.cssText = `left:${Math.random() * 100}%;background:${['#ffd23f', '#f3f1ec', '#9fc6c1'][i % 3]};animation-delay:${Math.random()}s`;
    document.body.append(bit);
    setTimeout(() => bit.remove(), 4500);
  }
}

$('connect').onclick = async () => {
  if (!navigator.bluetooth) return say(noBluetooth);
  try {
    device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: [P.SERVICE] });
  } catch (e) {
    return say(e.name === 'NotFoundError' ? 'No light chosen' : e.message);
  }
  try {
    $('connect').disabled = true;
    say('Connecting…');
    await queue;
    $('log').textContent = '';
    demo = false;
    device.addEventListener('gattserverdisconnected', disconnected);
    const service = await (await device.gatt.connect()).getPrimaryService(P.SERVICE);
    tx = await service.getCharacteristic(P.WRITE);
    const rx = await service.getCharacteristic(P.NOTIFY);
    rx.addEventListener('characteristicvaluechanged', ({ target: { value: v } }) => receive(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)));
    await rx.startNotifications();
    $('battery').textContent = '…';
    await begin(device.name || 'Your light');
    say('Connected. Hooray!');
    hooray();
  } catch (e) {
    log('! ' + e.message);
    if (demo) return; // the link dropped, and that is already on screen
    demo = true;
    if (device.gatt.connected) device.gatt.disconnect();
    pretend(/service/i.test(e.message) ? 'That device is not a Cliq (it has no light control service).' : e.message);
  }
};
$('disconnect').onclick = () => device.gatt.disconnect();

const run = (f, done) => async (e) => {
  try { await f(e); if (done) say(done); } catch (err) { log('! ' + err.message); say(err.message); }
};
const choose = (id, f) => $(id).addEventListener('click', run(async (e) => {
  const b = e.target.closest('button');
  if (b) await f(b.dataset.v);
}));
const select = (v) => { which = v === 'all' ? v : +v; draw(); };

choose('mode', (v) => openMode(+v));
choose('which', select);
$('light3d').onclick = (e) => {
  const i = e.target.dataset.i;
  if (i !== undefined) select(which === +i ? 'all' : i);
};
choose('pattern', (v) => { picked().forEach((l) => { l.pattern = +v; if (!old && l.level < 2) l.level = 19; }); return commit(); });
choose('looks', (v) => {
  const [, patterns, level] = LOOKS[v];
  draft.leds.forEach((l, i) => { l.pattern = patterns[i]; l.level = level; });
  if (old) draft.brightness = Math.round((level / 31) * 100);
  return commit();
});
$('bright').oninput = () => {
  const v = +$('bright').value;
  if (old) draft.brightness = v; else picked().forEach((l) => { l.level = v; });
  draw();
};
$('bright').onchange = run(() => commit()); // write once, when the slider is released
for (const k of ['sensitivity', 'duration', 'brakeBrightness', 'brakePattern']) choose(k, (v) => { draft[k] = +v; return commit(); });
for (const k of ['brake', 'sync']) $(k).onchange = run(() => { draft[k] = $(k).checked; return commit(); });
$('undo').onclick = run(async () => { draft = P.decodeMode(history.pop(), old); await commit(false); say('Undone'); });
choose('fw', (v) => { old = v === 'old'; history = []; show(mode); });

$('power').onclick = run(() => setFlag(P.FLAG.light, !(config[3] & P.FLAG.light)));
$('eco').onchange = run(() => setFlag(P.FLAG.eco, $('eco').checked), 'Saved');
$('sleep').onchange = run(() => setFlag(P.FLAG.sleep, $('sleep').checked), 'Saved');
$('theft').onchange = run(() => setConfig([config[0], config[1], +$('theft').checked, config[3]]), 'Saved');
$('unpair').onclick = run(() => setConfig(P.unpair(config)), 'Phone pairing cleared');
$('rename').onclick = run(async () => {
  const bytes = P.encodeName($('name').value);
  await send(CMD.NAME, bytes);
  $('lightname').textContent = $('name').value.trim();
}, 'Renamed');
$('reset').onclick = () => { $('ask').returnValue = ''; $('ask').showModal(); };
$('ask').onclose = run(async () => {
  if ($('ask').returnValue !== 'yes') return;
  afterReset = true; // the light may drop the connection before it answers
  try { await send(CMD.RESET, [], false); } catch (e) { afterReset = false; throw e; }
  say('Reset sent. Switch the light on once with its button, then connect again.');
});
$('copylog').onclick = run(() => navigator.clipboard.writeText($('log').textContent), 'Log copied');
$('copylink').onclick = run(() => navigator.clipboard.writeText(location.href), 'Link copied');

// iPadOS calls itself a Mac, but Macs have no touch screen.
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
const android = /Android/.test(navigator.userAgent);
const noBluetooth = ios ? 'Works in the Bluefy browser' : android ? 'Works in Chrome, Edge or Samsung Internet' : 'Works in Chrome or Edge';
const why = ios
  ? 'Browsers on iPhone and iPad can’t use Bluetooth. To control your light, open this page in the free Bluefy browser.'
  : `This browser can’t use Bluetooth. To control your light, open this page in Chrome${android ? ', Edge or Samsung Internet' : ' or Edge'}.`;
if (!navigator.bluetooth && (ios || android)) $(ios ? 'helpios' : 'helpandroid').open = true;
pretend(navigator.bluetooth ? 'Turn your light on and keep it close.' : noBluetooth);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
