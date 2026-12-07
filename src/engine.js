// Pure game logic: peas, bedtime, sleep scoring, streaks. No DOM, no storage.
// All times are epoch milliseconds; bedtimes are computed in the user's local time.

export const PEA_POINTS = { small: 1, big: 3, bad: 2 };

export const TIERS = [
  { id: 'perfect', max: 0, kaomoji: '(≧◡≦) ♡', line: 'Slept like a dream!' },
  { id: 'okay', max: 2, kaomoji: '(˘ω˘)', line: 'Not bad…' },
  { id: 'restless', max: 5, kaomoji: '(；￣Д￣)', line: 'Something was poking me…' },
  { id: 'awful', max: Infinity, kaomoji: '(×_×)', line: "I didn't sleep AT ALL" },
];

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

export const openTasks = (tasks) => tasks.filter((t) => t.doneAt == null);

export function currentPoints(tasks) {
  return openTasks(tasks).reduce((sum, t) => sum + taskPoints(t), 0);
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
    const open = tasks.filter((x) => isOpenAt(x, t));
    const points = open.reduce((s, x) => s + taskPoints(x), 0);
    const night = { at: t, date: nightLabel(t), points, tier: tierFor(points).id, peas: open.length };
    nights.push(night);
    fresh.push(night);
    for (const x of open) {
      if (x.size === 'small') {
        x.size = 'big';
        x.grewAt = t;
      } else {
        x.badPeas = (x.badPeas || 0) + 1;
      }
      x.nights = (x.nights || 0) + 1;
    }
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

export function addTask(state, { title, size }, now, id) {
  const clean = String(title || '').trim();
  if (!clean) throw new Error('Give the task a name');
  if (size !== 'small' && size !== 'big') throw new Error('Size must be small or big');
  const task = { id, title: clean.slice(0, 120), size, badPeas: 0, nights: 0, createdAt: now, doneAt: null };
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
  return { ...state, tasks: state.tasks.filter((t) => t.doneAt == null || now - t.doneAt < keepMs) };
}
