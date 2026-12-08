import * as E from './engine.js';
import { load, save, newId } from './store.js';
import { loadArt, drawScene, W, H, CX, DROP_MS } from './scene.js';
import { play, soundOn, setSound } from './sound.js';
import { pixelBackdrop } from './backdrop.js';

// Peas poke her: the count is discomfort, not a score, so it's "pokes" rather than points.
const pokes = (n) => `${n} poke${n === 1 ? '' : 's'}`;

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const screen = canvas.getContext('2d');
// The scene is drawn at its native W×H into a buffer, then copied to the visible canvas
// at the screen's real pixel size, so CSS never shrinks the pixel art (which drops pixels).
const buffer = document.createElement('canvas');
buffer.width = W;
buffer.height = H;
const g = buffer.getContext('2d');
if (new URLSearchParams(location.search).has('debug')) window.__pea = { buffer }; // for inspecting the raw scene

document.body.style.setProperty('--backdrop', `url(${pixelBackdrop()})`);

// Laptops: the whole room always shows (canopy never cut), anchored top-right; spare width is
// filled by stretching the left wall, spare height by stretching the floor. Phones: the room
// covers the top of the screen, centred on the bed.
// Scale: whole device pixels per scene pixel when that's within 10% of the best fit, so pixels
// stay even; otherwise the exact fit.
const PHONE_FOCUS = { x: CX, y: 148 }; // leaves room for the title above her head and the rug above the panel
let view = { k: 1, dx: 0, dy: 0, dpr: 1 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const evenScale = (s) => { const i = Math.floor(s); return i >= 1 && i >= 0.9 * s ? i : s; };

function present() {
  const dpr = window.devicePixelRatio || 1;
  const cw = Math.round((canvas.clientWidth || W) * dpr);
  const ch = Math.round((canvas.clientHeight || H) * dpr);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }
  screen.imageSmoothingEnabled = false;
  let k;
  let dx;
  let dy;
  if (cw / dpr >= 900) {
    k = evenScale(Math.min(cw / W, ch / H));
    const dw = Math.round(W * k);
    const dh = Math.round(H * k);
    dx = cw - dw;
    dy = 0;
    screen.drawImage(buffer, dx, dy, dw, dh);
    if (dx > 0) screen.drawImage(buffer, 0, 0, 1, H, 0, 0, dx, dh); // more wall on the left
    if (ch > dh) {
      screen.drawImage(buffer, 0, H - 1, W, 1, dx, dh, dw, ch - dh); // more floor below
      if (dx > 0) screen.drawImage(buffer, 0, H - 1, 1, 1, 0, dh, dx, ch - dh);
    }
  } else {
    const fit = Math.max(cw / W, ch / H); // cover: smallest scale with no gaps
    k = Math.ceil(fit) <= fit * 1.1 ? Math.ceil(fit) : fit; // whole pixels unless that zooms in too far
    dx = clamp(Math.round(cw / 2 - PHONE_FOCUS.x * k), cw - W * k, 0);
    dy = clamp(Math.round(ch / 2 - PHONE_FOCUS.y * k), ch - H * k, 0);
    screen.drawImage(buffer, dx, dy, W * k, H * k);
  }
  if (k !== view.k || dpr !== view.dpr) document.documentElement.style.setProperty('--s', (k / dpr).toFixed(3));
  view = { k, dx, dy, dpr };
}
// The name spans exactly the panel's width (phones: the masthead's), so their edges line up.
function fitTitle() {
  const title = document.querySelector('.masthead .title');
  const target = (window.innerWidth >= 900 ? document.querySelector('.panel') : title.parentElement).getBoundingClientRect().width;
  const size = parseFloat(getComputedStyle(title).fontSize);
  const w = title.scrollWidth - 3; // minus the text shadow's 3px
  if (w > 0) document.documentElement.style.setProperty('--title-size', `${Math.floor(size * (target - 3) / w * 10) / 10}px`);
}
// Laptop: scale the whole panel up until it sits a comfortable gap from the canopy, so the left
// column balances the bed instead of leaving a dead band between them. Phones: no scaling.
const CANOPY_LEFT = 180; // scene x of the left curtain's outer edge
function fitLayout() {
  layoutDirty = false;
  const panel = document.querySelector('.panel');
  let ui = 1;
  if (window.innerWidth >= 900) {
    const canopy = (view.dx + CANOPY_LEFT * view.k) / view.dpr;
    // a generous gap and a low cap: big enough to balance the bed, never so big it shouts
    const gap = Math.max(96, window.innerWidth * 0.12);
    ui = Math.min(1.2, Math.max(1, (canopy - gap - panel.offsetLeft) / panel.offsetWidth));
  }
  document.documentElement.style.setProperty('--ui', ui.toFixed(3));
  fitTitle();
  fitTitle(); // second pass: the font's width isn't exactly linear in its size
}
let layoutDirty = true;
window.addEventListener('resize', () => { layoutDirty = true; draw(); });
document.fonts.ready.then(() => { layoutDirty = true; draw(); });

let { state, persistent, recovered } = load(Date.now());
let size = 'small';
let repeat = 'once';
const today = () => E.todayLabel(Date.now(), state.settings.bedtime);
const drops = new Map(); // pea key → time it was added, for the falling animation
let art = null;
let replay = null; // { nights, growth, nightTasks, start, cardShown, leaving }

const TIER = Object.fromEntries(E.TIERS.map((t) => [t.id, t]));
const label = (id) => id[0].toUpperCase() + id.slice(1);
const HELLO = '(◕‿◕)';

// ---------- state changes ----------

function commit(next) {
  state = next;
  if (!save(state)) persistent = false;
  render();
}

function growthSummary(before, after) {
  let grew = 0;
  let rotten = 0;
  const prev = new Map(before.map((t) => [t.id, t]));
  for (const t of after) {
    const b = prev.get(t.id);
    if (!b) continue;
    if (b.size === 'small' && t.size === 'big') grew++;
    rotten += (t.badPeas || 0) - (b.badPeas || 0);
  }
  return { grew, rotten };
}

/** Play out any bedtimes that have passed; start the night replay if there were any. */
function checkBedtime() {
  const now = Date.now();
  const prev = state;
  const r = E.resolveBedtimes(state, now);
  if (!r.fresh.length) return;
  const last = r.fresh[r.fresh.length - 1];
  // the peas exactly as they were at the last bedtime (before that night's growth)
  const nightTasks = E.resolveBedtimes(prev, last.at - 1).state.tasks
    .filter((t) => E.isOpenAt(t, last.at) && E.isDueOn(t, last.date))
    .map((t) => ({ ...t, doneAt: null }));
  replay = {
    nights: r.fresh,
    growth: growthSummary(prev.tasks, r.state.tasks),
    nightTasks,
    start: performance.now(),
    cardShown: false,
    leaving: 0,
  };
  commit(E.pruneDone(r.state, now));
  if (art) startReplayClock();
}

let cardTimer = 0;
/** Start the night fade, and show the result card after it on a timer (not tied to frame rate). */
function startReplayClock() {
  replay.start = performance.now();
  clearTimeout(cardTimer);
  cardTimer = setTimeout(() => { if (replay && !replay.cardShown) showMorningCard(); }, 3200);
}

// ---------- rendering ----------

function render() {
  renderStatus();
  renderList();
  renderStorageNote();
  draw();
}

function bedtimeIn() {
  const ms = E.nextBedtimeAfter(Date.now(), state.settings.bedtime) - Date.now();
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h ? `${h}h ${m}m` : `${m}m`;
}

function renderStatus() {
  const pts = E.currentPoints(state.tasks, today());
  const tier = E.tierFor(pts);
  $('t-points').textContent = pokes(pts);
  $('t-tier').textContent = `${label(tier.id)} ${E.kaomojiFor(tier.id, today())}`;
  $('tonight').dataset.tier = tier.id;
  $('t-bedtime').textContent = `She dozes off in ${bedtimeIn()}`;
}

function peaIcons(t) {
  const main = `<span class="pea pea-${t.size}"></span>`;
  const bad = Math.min(t.badPeas || 0, 4);
  const extra = (t.badPeas || 0) - bad;
  return main + '<span class="pea pea-bad"></span>'.repeat(bad) + (extra > 0 ? `<small>+${extra}</small>` : '');
}

const REPEAT_TAG = { daily: 'Every day', weekdays: 'Weekdays' };
function badge(t) {
  if (E.isRepeating(t)) return `<span class="badge repeat">↻ ${REPEAT_TAG[t.repeat]}</span>`;
  if (t.grewAt && t.grewAt === state.lastResolvedAt) return '<span class="badge">grew big overnight</span>';
  if (t.badPeas) return `<span class="badge rotten">${t.badPeas} rotten pea${t.badPeas > 1 ? 's' : ''}</span>`;
  return '';
}

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const seen = new Set(); // tasks already shown, so only new ones animate in
function renderList() {
  const open = E.openTasks(state.tasks, today()).sort((a, b) => a.createdAt - b.createdAt);
  $('list').innerHTML = open.map((t) => `
    <li class="item${seen.has(t.id) ? '' : ' new'}" data-id="${t.id}">
      <button type="button" class="check" data-act="done" aria-label="Finish ${esc(t.title)}"></button>
      <span class="peas" aria-label="${t.size} pea${t.badPeas ? ` and ${t.badPeas} rotten` : ''}">${peaIcons(t)}</span>
      <span class="name"><span>${esc(t.title)}</span>${badge(t)}</span>
      <span class="cost">${pokes(E.taskPoints(t))}</span>
      <button type="button" class="del" data-act="del" aria-label="Delete ${esc(t.title)}">×</button>
    </li>`).join('');
  open.forEach((t) => seen.add(t.id));
  $('empty').hidden = open.length > 0;

  const done = state.tasks.filter((t) => t.doneAt != null && t.doneAt > state.lastResolvedAt);
  $('done-wrap').hidden = done.length === 0;
  $('done-count').textContent = done.length;
  $('done').innerHTML = done.map((t) => `
    <li class="item" data-id="${t.id}">
      <button type="button" class="check" data-act="undo" aria-label="Undo ${esc(t.title)}">✓</button>
      <span class="name">${esc(t.title)}</span>
    </li>`).join('');
}

function renderStorageNote() {
  const n = $('storage-note');
  if (!persistent) n.textContent = "Your browser is blocking storage, so peas won't be saved after you close this tab.";
  else if (recovered) n.textContent = "Your saved game couldn't be read, so it started fresh. A backup copy was kept.";
  n.hidden = persistent && !recovered;
}

function placeBubble(head, text) {
  const b = $('bubble');
  if (!text) { b.hidden = true; return; }
  b.hidden = false;
  if (b.textContent !== text) b.textContent = text;
  const r = canvas.getBoundingClientRect();
  b.style.left = `${r.left + (view.dx + head.headX * view.k) / view.dpr}px`;
  b.style.top = `${r.top + (view.dy + head.headY * view.k) / view.dpr}px`;
}

function frame(now) {
  requestAnimationFrame(frame);
  if (!document.hidden) draw(now);
}

/** Draw one frame now. Also called directly on changes, since rAF pauses in hidden tabs. */
function draw(now = performance.now()) {
  if (!art) return;
  const lastNight = state.nights[state.nights.length - 1];
  let mood = lastNight ? lastNight.tier : 'okay';
  const day = today();
  let wobble = E.tierFor(E.currentPoints(state.tasks, day)).id;
  let tasks = state.tasks.filter((t) => E.isDueOn(t, day));
  let night = 0;
  let asleep = false;
  // tapping her steps through the faces of the same tier; before her first night: hello, then Perfect faces
  let bubble = lastNight ? E.kaomojiFor(lastNight.tier, lastNight.date, faceShift)
    : faceShift % 4 === 0 ? HELLO : E.kaomojiFor('perfect', '', faceShift % 4 - 1);

  if (replay) {
    const e = now - replay.start;
    const shown = replay.nights[replay.nights.length - 1];
    night = replay.leaving ? Math.max(0, 1 - (now - replay.leaving) / 900) : Math.min(1, e / 1200);
    asleep = night > 0.5;
    if (asleep) {
      mood = shown.tier;
      wobble = shown.tier;
      tasks = replay.nightTasks;
      bubble = null;
    }
    if (replay.leaving && night === 0) replay = null;
  }

  for (const [k, t0] of drops) if (now - t0 > DROP_MS) drops.delete(k);
  const head = drawScene(g, art, { tasks, mood, wobble, night, asleep, t: now, drops });
  present();
  placeBubble(head, bubble);
  princessBox = asleep ? null : head.box;
  if (layoutDirty) fitLayout();
  canvas.setAttribute('aria-label',
    asleep ? `Night. The princess is sleeping ${mood}.`
      : `The princess slept ${mood} last night. ${head.peas} pea${head.peas === 1 ? '' : 's'} under her mattresses.`);
}

// ---------- tap the princess: she changes her face ----------

let faceShift = 0;
let princessBox = null; // [x, y, w, h] in scene pixels, while she's awake
/** Screen point → is it on the princess? (inverse of present(): scene px = (device px − offset) / k) */
function onPrincess(e) {
  if (!princessBox) return false;
  const x = (e.clientX * view.dpr - view.dx) / view.k;
  const y = (e.clientY * view.dpr - view.dy) / view.k;
  const [bx, by, bw, bh] = princessBox;
  return x >= bx - 2 && x < bx + bw + 2 && y >= by - 2 && y < by + bh + 2;
}
canvas.addEventListener('click', (e) => {
  if (!onPrincess(e)) return;
  faceShift += 1;
  play('tick');
  draw();
});
canvas.addEventListener('pointermove', (e) => canvas.classList.toggle('over-princess', onPrincess(e)));

// ---------- morning card ----------

function showMorningCard() {
  replay.cardShown = true;
  const nights = replay.nights;
  const last = nights[nights.length - 1];
  const tier = TIER[last.tier];
  $('m-title').textContent = 'Last night';
  $('m-kaomoji').textContent = E.kaomojiFor(last.tier, last.date);
  $('m-tier').textContent = `${label(last.tier)}, ${pokes(last.points)}`;
  // the line appears word by word (checklist #10)
  $('m-line').innerHTML = tier.line.split(' ')
    .map((w, i) => `<span style="--i:${i}">${esc(w)}</span>`).join(' ');

  const { current } = E.streaks(state.nights);
  const broke = E.brokenStreak(state.nights);
  $('m-streak').textContent = E.isGoodNight(last.tier)
    ? `Good-sleep streak: ${current} night${current === 1 ? '' : 's'}`
    : broke ? `Streak broken at ${broke} night${broke === 1 ? '' : 's'}` : 'No streak yet';

  const { grew, rotten } = replay.growth;
  const parts = [];
  if (grew) parts.push(`${grew} small pea${grew > 1 ? 's' : ''} grew big`);
  if (rotten) parts.push(`${rotten} rotten pea${rotten > 1 ? 's' : ''} appeared`);
  $('m-growth').textContent = parts.length ? `Overnight: ${parts.join(', ')}.` : '';
  $('m-growth').hidden = !parts.length;

  const earlier = nights.slice(0, -1).slice(-6).reverse();
  $('m-more').innerHTML = earlier.length
    ? `<li><strong>While you were away</strong><span></span><span></span></li>` +
      earlier.map((n) => `<li><span>${fmtDate(n.date)}</span><span>${E.kaomojiFor(n.tier, n.date)}</span><span>${pokes(n.points)}</span></li>`).join('')
    : '';
  if (nights.length > 7) $('m-more').insertAdjacentHTML('beforeend', `<li><span>…and ${nights.length - 7} more</span><span></span><span></span></li>`);
  openOverlay('morning');
  play('chime');
}

$('m-ok').addEventListener('click', () => {
  closeOverlay('morning');
  if (replay) replay.leaving = performance.now();
});

// ---------- overlays ----------

let lastFocus = null;
function openOverlay(id) {
  lastFocus = document.activeElement;
  $(id).hidden = false;
  const f = $(id).querySelector('input, button.primary, button');
  if (f) f.focus();
}
function closeOverlay(id) {
  $(id).hidden = true;
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
function dismiss(id) {
  if (id === 'morning') $('m-ok').click();
  else closeOverlay(id);
}
document.querySelectorAll('.overlay .close, .overlay .card-x').forEach((b) =>
  b.addEventListener('click', () => dismiss(b.closest('.overlay').id)));
// tap anywhere outside the card to close it
document.querySelectorAll('.overlay').forEach((o) =>
  o.addEventListener('click', (e) => { if (e.target === o) dismiss(o.id); }));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (adderOpen) return closeAdder();
  for (const id of ['log', 'settings', 'guide']) if (!$(id).hidden) closeOverlay(id);
  if (!$('morning').hidden) $('m-ok').click();
});

function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

$('open-log').addEventListener('click', () => {
  const { current, best } = E.streaks(state.nights);
  $('streak-now').textContent = current;
  $('streak-best').textContent = best;
  const rows = state.nights.slice(-60).reverse();
  $('log-list').innerHTML = rows.length
    ? rows.map((n) => `<li class="${E.isGoodNight(n.tier) ? 'good' : ''}"><span>${fmtDate(n.date)}</span><span class="k">${E.kaomojiFor(n.tier, n.date)}</span><span>${pokes(n.points)}</span></li>`).join('')
    : '<li><span>No nights yet. Her first bedtime is tonight.</span><span></span><span></span></li>';
  openOverlay('log');
});

// Bedtime picker: big time with − / + (15 min), quick picks, live preview. Value in minutes.
let pendingBedtime = 0;
const STEP = 15;
const toHHMM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const fromHHMM = (hhmm) => { const { h, min } = E.parseBedtime(hhmm); return h * 60 + min; };
const fmt12 = (m) => {
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
function renderBedtimePicker() {
  const v = $('bt-value');
  v.textContent = fmt12(pendingBedtime);
  v.setAttribute('aria-valuenow', String(pendingBedtime));
  v.setAttribute('aria-valuetext', fmt12(pendingBedtime));
  document.querySelectorAll('#settings .chip').forEach((c) =>
    c.setAttribute('aria-pressed', String(Number(c.dataset.min) === pendingBedtime)));
  const ms = E.nextBedtimeAfter(Date.now(), toHHMM(pendingBedtime)) - Date.now();
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  $('bt-preview').textContent = `Tonight that's in ${h ? `${h}h ` : ''}${m}m.`;
}
function nudgeBedtime(delta) {
  pendingBedtime = (pendingBedtime + delta + 1440) % 1440;
  play('tick');
  renderBedtimePicker();
}
$('bt-minus').addEventListener('click', () => nudgeBedtime(-STEP));
$('bt-plus').addEventListener('click', () => nudgeBedtime(STEP));
$('bt-value').addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); nudgeBedtime(STEP); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); nudgeBedtime(-STEP); }
});
document.querySelectorAll('#settings .chip').forEach((c) =>
  c.addEventListener('click', () => { pendingBedtime = Number(c.dataset.min); play('tick'); renderBedtimePicker(); }));

$('open-settings').addEventListener('click', () => {
  pendingBedtime = fromHHMM(state.settings.bedtime);
  renderBedtimePicker();
  openOverlay('settings');
});
$('settings-form').addEventListener('submit', (e) => {
  e.preventDefault();
  commit(E.setBedtime(state, toHHMM(pendingBedtime)));
  closeOverlay('settings');
});

// ---------- task form & list ----------

// Two steps, sliding in over the window wall: 1) how important (pea size), 2) what's the task.
let adderOpen = false;
const adder = $('add');

function setStep(n) {
  adder.dataset.step = String(n);
  if (n === 1) adder.querySelector(`.pick[data-size="${size}"]`).focus();
  else $('add-title').focus();
}
const EXAMPLES = [
  'Reply to that email', 'Book the dentist', 'Pay the phone bill', 'Water the plants',
  'Call Grandma', 'Do the laundry', 'Send the invoice', 'Buy groceries', 'Renew the passport',
];
function openAdder() {
  adderOpen = true;
  $('add-title').placeholder = `e.g. ${EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]}`;
  adder.inert = false;
  adder.classList.add('open');
  $('open-add').setAttribute('aria-expanded', 'true');
  setStep(1);
  play('tick');
}
function closeAdder() {
  adderOpen = false;
  adder.classList.remove('open');
  adder.inert = true;
  $('open-add').setAttribute('aria-expanded', 'false');
  $('add-error').hidden = true;
  $('open-add').focus();
}
$('open-add').addEventListener('click', () => (adderOpen ? closeAdder() : openAdder()));
$('add-close').addEventListener('click', closeAdder);
$('add-back').addEventListener('click', () => { play('tick'); setStep(1); });
adder.querySelectorAll('.pick').forEach((b) =>
  b.addEventListener('click', () => {
    size = b.dataset.size;
    $('add-size-label').innerHTML = `<span class="pea pea-${size}" aria-hidden="true"></span>${size === 'big' ? 'Big pea' : 'Small pea'}`;
    play('tick');
    setStep(2);
  }));

adder.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('add-title');
  try {
    checkBedtime(); // a pea added after midnight belongs to the new day
    const id = newId();
    commit(E.addTask(state, { title: input.value, size, repeat }, Date.now(), id));
    drops.set(`${id}:main`, performance.now());
    play('plop', (DROP_MS * 0.75) / 1000); // as it lands
    input.value = '';
    $('add-error').hidden = true;
    repeat = 'once';
    document.querySelectorAll('.repeat-opt').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.repeat === 'once')));
    setStep(1);
  } catch (err) {
    $('add-error').textContent = err.message === 'Give the task a name' ? 'Name the task first.' : err.message;
    $('add-error').hidden = false;
  }
});
$('add-title').addEventListener('input', () => { $('add-error').hidden = true; });
document.querySelectorAll('.repeat-opt').forEach((b) =>
  b.addEventListener('click', () => {
    repeat = b.dataset.repeat;
    document.querySelectorAll('.repeat-opt').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    play('tick');
  }));

function renderSound() {
  const label = soundOn() ? 'Sound on (tap to mute)' : 'Sound off (tap to turn on)';
  $('sound').setAttribute('aria-pressed', String(soundOn()));
  $('sound').setAttribute('aria-label', label);
  $('sound').title = label;
}
$('open-guide').addEventListener('click', () => openOverlay('guide'));
$('sound').addEventListener('click', () => { setSound(!soundOn()); renderSound(); });
renderSound();

function onListClick(e) {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = btn.closest('[data-id]').dataset.id;
  const act = btn.dataset.act;
  if (act === 'done') { play('pop'); commit(E.completeTask(state, id, Date.now())); }
  if (act === 'undo') { play('undo'); commit(E.uncompleteTask(state, id)); }
  if (act === 'del') {
    if (btn.classList.contains('confirm')) return commit(E.deleteTask(state, id));
    btn.classList.add('confirm');
    btn.textContent = 'Delete?';
    setTimeout(() => { if (btn.isConnected) { btn.classList.remove('confirm'); btn.textContent = '×'; } }, 3000);
  }
}
$('list').addEventListener('click', onListClick);
$('done').addEventListener('click', onListClick);

// ---------- start ----------

render();
checkBedtime();
// first visit: show how it works once
try {
  if (!localStorage.getItem('pea-princess:guided') && !state.tasks.length && !state.nights.length) {
    openOverlay('guide');
  }
  localStorage.setItem('pea-princess:guided', '1');
} catch { /* storage blocked */ }
setInterval(() => { checkBedtime(); renderStatus(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkBedtime(); render(); } });

loadArt()
  .then((a) => {
    art = a;
    if (replay) startReplayClock(); // start the night fade once there's art to show
    draw();
    requestAnimationFrame(frame);
  })
  .catch((err) => {
    $('t-bedtime').textContent = `Couldn't load the art (${err.message}). The list still works.`;
  });
