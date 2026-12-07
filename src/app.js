import * as E from './engine.js';
import { load, save, newId } from './store.js';
import { loadArt, drawScene, W, H } from './scene.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const screen = canvas.getContext('2d');
// The scene is drawn at its native 500×376 into a buffer, then copied to the visible canvas
// at the screen's real pixel size, so CSS never shrinks the pixel art (which drops pixels).
const buffer = document.createElement('canvas');
buffer.width = W;
buffer.height = H;
const g = buffer.getContext('2d');
if (new URLSearchParams(location.search).has('debug')) window.__pea = { buffer }; // for inspecting the raw scene

function present() {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round((canvas.clientWidth || W) * dpr); // clientWidth is 0 while not laid out
  const h = Math.round((w * H) / W);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  screen.imageSmoothingEnabled = false;
  screen.drawImage(buffer, 0, 0, w, h);
}

let { state, persistent, recovered } = load(Date.now());
let size = 'small';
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
    .filter((t) => E.isOpenAt(t, last.at))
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
  const pts = E.currentPoints(state.tasks);
  const tier = E.tierFor(pts);
  $('status').innerHTML =
    `Tonight so far: <strong>${pts} pt${pts === 1 ? '' : 's'}</strong>, ${label(tier.id)} ${tier.kaomoji}` +
    ` · <span class="nowrap">bedtime in ${bedtimeIn()}</span>`;
}

function peaIcons(t) {
  const main = `<span class="pea pea-${t.size}"></span>`;
  const bad = Math.min(t.badPeas || 0, 4);
  const extra = (t.badPeas || 0) - bad;
  return main + '<span class="pea pea-bad"></span>'.repeat(bad) + (extra > 0 ? `<small>+${extra}</small>` : '');
}

function badge(t) {
  if (t.grewAt && t.grewAt === state.lastResolvedAt) return '<span class="badge">grew big overnight</span>';
  if (t.badPeas) return `<span class="badge rotten">${t.badPeas} rotten pea${t.badPeas > 1 ? 's' : ''}</span>`;
  return '';
}

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function renderList() {
  const open = E.openTasks(state.tasks).sort((a, b) => a.createdAt - b.createdAt);
  $('list').innerHTML = open.map((t) => `
    <li class="item" data-id="${t.id}">
      <button type="button" class="check" data-act="done" aria-label="Finish ${esc(t.title)}"></button>
      <span class="peas" aria-label="${t.size} pea${t.badPeas ? ` and ${t.badPeas} rotten` : ''}">${peaIcons(t)}</span>
      <span class="name">${esc(t.title)}</span>
      ${badge(t)}
      <button type="button" class="del" data-act="del" aria-label="Delete ${esc(t.title)}">×</button>
    </li>`).join('');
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
  b.style.left = `${(head.headX / W) * 100}%`;
  b.style.top = `${(head.headY / H) * 100}%`;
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
  let wobble = E.tierFor(E.currentPoints(state.tasks)).id;
  let tasks = state.tasks;
  let night = 0;
  let asleep = false;
  let bubble = lastNight ? TIER[lastNight.tier].kaomoji : HELLO;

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

  const head = drawScene(g, art, { tasks, mood, wobble, night, asleep, t: now });
  present();
  placeBubble(head, bubble);
  canvas.setAttribute('aria-label',
    asleep ? `Night. The princess is sleeping ${mood}.`
      : `The princess slept ${mood} last night. ${head.peas} pea${head.peas === 1 ? '' : 's'} under her mattresses.`);
}

// ---------- morning card ----------

function showMorningCard() {
  replay.cardShown = true;
  const nights = replay.nights;
  const last = nights[nights.length - 1];
  const tier = TIER[last.tier];
  $('m-title').textContent = 'Last night';
  $('m-kaomoji').textContent = tier.kaomoji;
  $('m-tier').textContent = `${label(last.tier)}, ${last.points} pt${last.points === 1 ? '' : 's'}`;
  $('m-line').textContent = tier.line;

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
      earlier.map((n) => `<li><span>${fmtDate(n.date)}</span><span>${TIER[n.tier].kaomoji}</span><span>${n.points} pts</span></li>`).join('')
    : '';
  if (nights.length > 7) $('m-more').insertAdjacentHTML('beforeend', `<li><span>…and ${nights.length - 7} more</span><span></span><span></span></li>`);
  openOverlay('morning');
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
document.querySelectorAll('.overlay .close').forEach((b) =>
  b.addEventListener('click', () => closeOverlay(b.closest('.overlay').id)));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const id of ['log', 'settings']) if (!$(id).hidden) closeOverlay(id);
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
    ? rows.map((n) => `<li class="${E.isGoodNight(n.tier) ? 'good' : ''}"><span>${fmtDate(n.date)}</span><span class="k">${TIER[n.tier].kaomoji}</span><span>${n.points} pts</span></li>`).join('')
    : '<li><span>No nights yet. Her first bedtime is tonight.</span><span></span><span></span></li>';
  openOverlay('log');
});

$('open-settings').addEventListener('click', () => {
  $('bedtime').value = state.settings.bedtime.padStart(5, '0');
  openOverlay('settings');
});
$('settings-form').addEventListener('submit', (e) => {
  e.preventDefault();
  try {
    commit(E.setBedtime(state, $('bedtime').value));
    closeOverlay('settings');
  } catch (err) {
    $('bedtime').setCustomValidity(err.message);
    $('bedtime').reportValidity();
  }
});
$('bedtime').addEventListener('input', () => $('bedtime').setCustomValidity(''));

// ---------- task form & list ----------

document.querySelectorAll('.size-btn').forEach((b) =>
  b.addEventListener('click', () => {
    size = b.dataset.size;
    document.querySelectorAll('.size-btn').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  }));

$('add').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $('add-title');
  try {
    checkBedtime(); // a pea added after midnight belongs to the new day
    commit(E.addTask(state, { title: input.value, size }, Date.now(), newId()));
    input.value = '';
    $('add-error').hidden = true;
    input.focus();
  } catch (err) {
    $('add-error').textContent = err.message === 'Give the task a name' ? 'Name the task first.' : err.message;
    $('add-error').hidden = false;
  }
});
$('add-title').addEventListener('input', () => { $('add-error').hidden = true; });
$('add-title').removeAttribute('required'); // we show our own message instead of the browser's

function onListClick(e) {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = btn.closest('[data-id]').dataset.id;
  const act = btn.dataset.act;
  if (act === 'done') commit(E.completeTask(state, id, Date.now()));
  if (act === 'undo') commit(E.uncompleteTask(state, id));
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
    $('status').textContent = `Couldn't load the art (${err.message}). The list still works.`;
  });
