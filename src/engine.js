// Pure game logic: peas, bedtime, sleep scoring, streaks. No DOM, no storage.
// All times are epoch milliseconds; bedtimes are computed in the user's local time.

export const PEA_POINTS = { small: 1, big: 3, bad: 2 };

export const TIERS = [
  { id: 'perfect', max: 0, kaomoji: '(≧◡≦) ♡', faces: ['(≧◡≦) ♡', '(❀❛ ֊ ❛„)♡', '(˶ᵔ ᵕ ᵔ˶) ♡'], line: 'Slept like a dream!' },
  { id: 'okay', max: 2, kaomoji: '(˘ω˘)', faces: ['(˘ω˘)', '(˶ˆ꒳ˆ˵)', '( ˘▽˘)っ'], line: 'Not bad…' },
  { id: 'restless', max: 5, kaomoji: '(；￣Д￣)', faces: ['(；￣Д￣)', '(˚ ˃̣̣̥⌓˂̣̣̥ ) ‧º', '(￣ヘ￣;)'], line: 'Something was poking me…' },
  { id: 'awful', max: Infinity, kaomoji: '(×_×)', faces: ['(×_×)', '凸( •̀_•́ )凸', '(ಥ_ಥ)'], line: "I didn't sleep AT ALL" },
];

/** One of the tier's faces, picked by a seed (a night's date) so it stays put all day;
 *  `shift` steps to the next face of the same tier (tapping the princess). */
export function kaomojiFor(tierId, seed = '', shift = 0) {
  const faces = TIERS.find((t) => t.id === tierId).faces;
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return faces[(h + shift) % faces.length];
}

export const DEFAULT_BEDTIME = '00:00';
// If the app hasn't been opened for longer than this many nights, older nights are skipped.
export const MAX_CATCHUP_NIGHTS = 400;

export function tierFor(points) {
  return TIERS.find((t) => points <= t.max);
}

export const isGoodNight = (tierId) => tierId === 'perfect' || tierId === 'okay';

/** Points one task contributes: its own pea plus its bad peas. */
export function taskPoints(task) {
  return PEA_POINTS[task.size] + PEA_POINTS.bad * (task.badPeas || 0);
}

/** Was this task on the list (created, not yet done) at instant `ms`? */
export function isOpenAt(task, ms) {
  return task.createdAt <= ms && (task.doneAt == null || task.doneAt > ms);
}

// ---- repeating tasks ----
// repeat: 'once' (default) | 'daily' | 'weekdays' (Mon–Fri). A repeating task comes back fresh
// after every bedtime; if it's still open on a night it's due, it pokes her (its points) but
// never grows. A weekday task isn't due — and isn't shown — on Saturday or Sunday.
export const REPEATS = ['once', 'daily', 'weekdays'];
export const isRepeating = (task) => task.repeat === 'daily' || task.repeat === 'weekdays';

/** Is the task due on the day `label` (YYYY-MM-DD, as from nightLabel)? */
export function isDueOn(task, label) {
  if (task.repeat !== 'weekdays' || !label) return true;
  const [y, m, d] = label.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  return dow >= 1 && dow <= 5;
}

/** Which day the user is living in now: the night that the next bedtime belongs to. */
export const todayLabel = (now, bedtime) => nightLabel(nextBedtimeAfter(now, bedtime));

/** Open tasks that are on today's list (all of them if no day is given). */
export const openTasks = (tasks, label) => tasks.filter((t) => t.doneAt == null && isDueOn(t, label));

export function currentPoints(tasks, label) {
  return openTasks(tasks, label).reduce((sum, t) => sum + taskPoints(t), 0);
}

export function parseBedtime(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm));
  if (!m) throw new Error(`Bad bedtime "${hhmm}" — use HH:MM`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) throw new Error(`Bad bedtime "${hhmm}" — use HH:MM`);
  return { h, min };
}

/** First bedtime strictly after `ms`, in local time (DST-safe: steps by calendar day). */
export function nextBedtimeAfter(ms, hhmm) {
  const { h, min } = parseBedtime(hhmm);
  const d = new Date(ms);
  let day = 0;
  let c = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, min, 0, 0);
  while (c.getTime() <= ms) {
    day += 1;
    c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + day, h, min, 0, 0);
  }
  return c.getTime();
}

/** The calendar date a night "belongs to": a midnight bedtime on the 8th is the night of the 7th. */
export function nightLabel(bedtimeMs) {
  const d = new Date(bedtimeMs - 12 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function newState(now) {
  return { version: 1, tasks: [], nights: [], settings: { bedtime: DEFAULT_BEDTIME }, lastResolvedAt: now };
}

/**
 * Play out every bedtime between lastResolvedAt and now, in order.
 * Each night: score the open peas, log the night, then grow them
 * (small → big; big → +1 bad pea). Returns the new state and the nights just played.
 */
export function resolveBedtimes(state, now) {
  const bedtime = state.settings.bedtime;
  const tasks = state.tasks.map((t) => ({ ...t }));
  const nights = [...state.nights];
  const fresh = [];
  let last = state.lastResolvedAt;
  let t = nextBedtimeAfter(last, bedtime);

  while (t <= now && fresh.length < MAX_CATCHUP_NIGHTS) {
    const date = nightLabel(t);
    const open = tasks.filter((x) => isOpenAt(x, t) && isDueOn(x, date));
    const points = open.reduce((s, x) => s + taskPoints(x), 0);
    const night = { at: t, date, points, tier: tierFor(points).id, peas: open.length };
    nights.push(night);
    fresh.push(night);
    for (const x of open) {
      if (isRepeating(x)) continue; // repeats poke but never grow
      if (x.size === 'small') {
        x.size = 'big';
        x.grewAt = t;
      } else {
        x.badPeas = (x.badPeas || 0) + 1;
      }
      x.nights = (x.nights || 0) + 1;
    }
    // repeating tasks come back fresh for the next day
    for (const x of tasks) if (isRepeating(x) && x.createdAt <= t && x.doneAt != null && x.doneAt <= t) x.doneAt = null;
    last = t;
    t = nextBedtimeAfter(t, bedtime);
  }
  if (t <= now) last = now; // hit the catch-up cap: skip the remaining ancient nights

  return { state: { ...state, tasks, nights, lastResolvedAt: last }, fresh };
}

export function streaks(nights) {
  let run = 0;
  let best = 0;
  for (const n of nights) {
    run = isGoodNight(n.tier) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current: run, best };
}

/** Length of the good streak that a bad night just ended (for "streak broken at N"). */
export function brokenStreak(nights) {
  if (!nights.length || isGoodNight(nights[nights.length - 1].tier)) return 0;
  let n = 0;
  for (let i = nights.length - 2; i >= 0 && isGoodNight(nights[i].tier); i--) n++;
  return n;
}

// ---- state updates (return new state; never mutate) ----

export function addTask(state, { title, size, repeat = 'once' }, now, id) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('Give the task a name');
  if (size !== 'small' && size !== 'big') throw new Error('Size must be small or big');
  if (!REPEATS.includes(repeat)) throw new Error('Repeat must be once, daily or weekdays');
  const task = { id, title: clean.slice(0, 120), size, badPeas: 0, nights: 0, createdAt: now, doneAt: null };
  if (repeat !== 'once') task.repeat = repeat;
  return { ...state, tasks: [...state.tasks, task] };
}

export function completeTask(state, id, now) {
  return { ...state, tasks: state.tasks.map((t) => (t.id === id && t.doneAt == null ? { ...t, doneAt: now } : t)) };
}

/** Undo a completion — only if it happened after the last bedtime (past nights are history). */
export function uncompleteTask(state, id) {
  return {
    ...state,
    tasks: state.tasks.map((t) =>
      t.id === id && t.doneAt != null && t.doneAt > state.lastResolvedAt ? { ...t, doneAt: null } : t,
    ),
  };
}

/** Deleting removes the task and all its peas, no penalty. */
export function deleteTask(state, id) {
  return { ...state, tasks: state.tasks.filter((t) => t.id !== id) };
}

export function setBedtime(state, hhmm) {
  parseBedtime(hhmm);
  return { ...state, settings: { ...state.settings, bedtime: hhmm } };
}

/** Drop completed tasks older than `keepMs` so storage doesn't grow forever. */
export function pruneDone(state, now, keepMs = 14 * 86400000) {
  return { ...state, tasks: state.tasks.filter((t) => isRepeating(t) || t.doneAt == null || now - t.doneAt < keepMs) };
}
