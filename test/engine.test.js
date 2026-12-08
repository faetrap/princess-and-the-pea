import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  tierFor, taskPoints, currentPoints, newState, addTask, completeTask, uncompleteTask, deleteTask,
  setBedtime, resolveBedtimes, streaks, brokenStreak, nextBedtimeAfter, nightLabel, pruneDone,
  todayLabel, openTasks, isDueOn, TIERS, kaomojiFor,
} from '../src/engine.js';

// Local-time helper: L(2026, 12, 7, 15) = 7 Dec 2026 15:00 in the test's TZ.
const L = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

function stateWith(tasks, at) {
  let s = newState(at);
  tasks.forEach(([title, size], i) => { s = addTask(s, { title, size }, at, `t${i}`); });
  return s;
}

test('sleep tiers follow the agreed point bands', () => {
  assert.equal(tierFor(0).id, 'perfect');
  assert.equal(tierFor(1).id, 'okay');
  assert.equal(tierFor(2).id, 'okay');
  assert.equal(tierFor(3).id, 'restless');
  assert.equal(tierFor(5).id, 'restless');
  assert.equal(tierFor(6).id, 'awful');
  assert.equal(tierFor(99).id, 'awful');
});

test('pea points: small 1, big 3, each bad pea 2', () => {
  assert.equal(taskPoints({ size: 'small', badPeas: 0 }), 1);
  assert.equal(taskPoints({ size: 'big', badPeas: 0 }), 3);
  assert.equal(taskPoints({ size: 'big', badPeas: 2 }), 7);
});

test('one ignored small task goes 1 → 3 → 5 → 7 → 9', () => {
  let s = stateWith([['Laundry', 'small']], L(2026, 12, 1, 10));
  const seen = [];
  for (let day = 1; day <= 5; day++) {
    seen.push(currentPoints(s.tasks));
    s = resolveBedtimes(s, L(2026, 12, day + 1, 9)).state; // next morning
  }
  assert.deepEqual(seen, [1, 3, 5, 7, 9]);
  assert.equal(s.tasks[0].size, 'big');
  assert.equal(s.tasks[0].badPeas, 4);
});

test('nights are scored on the peas present at bedtime, before they grow', () => {
  let s = stateWith([['A', 'small'], ['B', 'big']], L(2026, 12, 1, 10));
  const r = resolveBedtimes(s, L(2026, 12, 2, 8));
  assert.equal(r.fresh.length, 1);
  assert.equal(r.fresh[0].points, 4); // 1 + 3, scored before growth
  assert.equal(r.fresh[0].tier, 'restless');
  assert.equal(r.fresh[0].date, '2026-12-01');
  assert.equal(currentPoints(r.state.tasks), 3 + 3 + 2); // A grew big, B gained a bad pea
});

test('tasks done before bedtime do not count; done after bedtime do', () => {
  let s = stateWith([['A', 'big'], ['B', 'big']], L(2026, 12, 1, 10));
  s = completeTask(s, 't0', L(2026, 12, 1, 23, 59)); // before midnight
  const r = resolveBedtimes(s, L(2026, 12, 2, 8));
  assert.equal(r.fresh[0].points, 3);
  assert.equal(r.state.tasks.find((t) => t.id === 't0').badPeas, 0); // done tasks don't grow
});

test('tasks added after a bedtime are not counted for that night', () => {
  let s = newState(L(2026, 12, 1, 10));
  s = addTask(s, { title: 'Late', size: 'big' }, L(2026, 12, 2, 0, 30), 'x');
  const r = resolveBedtimes(s, L(2026, 12, 2, 9));
  assert.equal(r.fresh[0].points, 0);
  assert.equal(r.fresh[0].tier, 'perfect');
  assert.equal(r.state.tasks[0].badPeas, 0);
});

test('missed nights are all played out in order when the app reopens', () => {
  let s = stateWith([['A', 'small']], L(2026, 12, 1, 10));
  const r = resolveBedtimes(s, L(2026, 12, 5, 12)); // closed for 4 nights
  assert.deepEqual(r.fresh.map((n) => n.points), [1, 3, 5, 7]);
  assert.deepEqual(r.fresh.map((n) => n.date), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
  assert.equal(r.state.lastResolvedAt, L(2026, 12, 5, 0));
  // resolving again at the same moment plays nothing new
  assert.equal(resolveBedtimes(r.state, L(2026, 12, 5, 12)).fresh.length, 0);
});

test('custom bedtime 23:30 is respected', () => {
  let s = setBedtime(stateWith([['A', 'big']], L(2026, 12, 1, 10)), '23:30');
  assert.equal(resolveBedtimes(s, L(2026, 12, 1, 23, 29)).fresh.length, 0);
  const r = resolveBedtimes(s, L(2026, 12, 1, 23, 31));
  assert.equal(r.fresh.length, 1);
  assert.equal(r.fresh[0].date, '2026-12-01');
});

test('one night per calendar day across DST changes', () => {
  // US DST starts 8 Mar 2026 and ends 1 Nov 2026; Europe 29 Mar / 25 Oct. Cover both windows.
  for (const [start, end] of [[L(2026, 3, 1, 12), L(2026, 4, 5, 12)], [L(2026, 10, 20, 12), L(2026, 11, 8, 12)]]) {
    for (const bt of ['00:00', '02:30']) {
      const s = setBedtime(newState(start), bt);
      const { fresh } = resolveBedtimes(s, end);
      const dates = fresh.map((n) => n.date);
      assert.equal(new Set(dates).size, dates.length, `duplicate night with bedtime ${bt}`);
      const days = Math.round((end - start) / 86400000);
      assert.ok(Math.abs(fresh.length - days) <= 1, `${fresh.length} nights over ${days} days (${bt})`);
    }
  }
});

test('nextBedtimeAfter is strictly after', () => {
  const mid = L(2026, 12, 2, 0);
  assert.equal(nextBedtimeAfter(mid, '00:00'), L(2026, 12, 3, 0));
  assert.equal(nextBedtimeAfter(mid - 1, '00:00'), mid);
  assert.equal(nightLabel(mid), '2026-12-01');
});

test('streak: perfect/okay continue it, restless/awful break it', () => {
  const n = (tier) => ({ tier });
  assert.deepEqual(streaks([n('okay'), n('perfect'), n('restless'), n('okay'), n('okay')]), { current: 2, best: 2 });
  assert.deepEqual(streaks([n('perfect'), n('perfect'), n('perfect'), n('awful')]), { current: 0, best: 3 });
  assert.equal(brokenStreak([n('perfect'), n('okay'), n('awful')]), 2);
  assert.equal(brokenStreak([n('okay')]), 0);
});

test('delete removes the task and its peas with no penalty', () => {
  let s = stateWith([['A', 'big']], L(2026, 12, 1, 10));
  s = resolveBedtimes(s, L(2026, 12, 2, 9)).state;
  s = deleteTask(s, 't0');
  assert.equal(currentPoints(s.tasks), 0);
});

test('undo completion only within the same day', () => {
  let s = stateWith([['A', 'small']], L(2026, 12, 1, 10));
  s = completeTask(s, 't0', L(2026, 12, 1, 11));
  assert.equal(uncompleteTask(s, 't0').tasks[0].doneAt, null);
  const after = resolveBedtimes(s, L(2026, 12, 2, 9)).state;
  assert.notEqual(uncompleteTask(after, 't0').tasks[0].doneAt, null); // last night is history
});

test('addTask validates input', () => {
  const s = newState(0);
  assert.throws(() => addTask(s, { title: '   ', size: 'small' }, 0, 'a'));
  assert.throws(() => addTask(s, { title: 'x', size: 'huge' }, 0, 'a'));
  assert.throws(() => setBedtime(s, '25:00'));
});

test('pruneDone keeps open tasks and recent completions', () => {
  let s = stateWith([['A', 'small'], ['B', 'small']], L(2026, 12, 1));
  s = completeTask(s, 't0', L(2026, 12, 1));
  const pruned = pruneDone(s, L(2026, 12, 30));
  assert.deepEqual(pruned.tasks.map((t) => t.id), ['t1']);
});

// ---- repeating tasks ----

test('a missed daily task pokes every night but never grows', () => {
  let s = addTask(newState(L(2026, 12, 7, 9)), { title: 'Stretch', size: 'small', repeat: 'daily' }, L(2026, 12, 7, 9), 'd');
  const r = resolveBedtimes(s, L(2026, 12, 10, 9)); // 3 nights: Mon, Tue, Wed
  assert.deepEqual(r.fresh.map((n) => n.points), [1, 1, 1]);
  const t = r.state.tasks[0];
  assert.equal(t.size, 'small');
  assert.equal(t.badPeas, 0);
});

test('a finished daily task comes back after bedtime and that night is perfect', () => {
  let s = addTask(newState(L(2026, 12, 7, 9)), { title: 'Stretch', size: 'big', repeat: 'daily' }, L(2026, 12, 7, 9), 'd');
  s = completeTask(s, 'd', L(2026, 12, 7, 18));
  const r = resolveBedtimes(s, L(2026, 12, 8, 9));
  assert.equal(r.fresh[0].points, 0);
  assert.equal(r.state.tasks[0].doneAt, null); // back on the list for Tuesday
  assert.equal(currentPoints(r.state.tasks), 3);
});

test('a weekday task skips Saturday and Sunday nights', () => {
  let s = addTask(newState(L(2026, 12, 11, 9)), { title: 'Inbox zero', size: 'small', repeat: 'weekdays' }, L(2026, 12, 11, 9), 'w');
  const r = resolveBedtimes(s, L(2026, 12, 15, 9)); // nights of Fri, Sat, Sun, Mon
  assert.deepEqual(r.fresh.map((n) => [n.date, n.points]), [
    ['2026-12-11', 1], ['2026-12-12', 0], ['2026-12-13', 0], ['2026-12-14', 1],
  ]);
});

test('a weekday task is off the list on Saturday daytime and back on Monday', () => {
  const task = { id: 'w', title: 'x', size: 'small', badPeas: 0, createdAt: 0, doneAt: null, repeat: 'weekdays' };
  const sat = todayLabel(L(2026, 12, 12, 14), '00:00');
  const mon = todayLabel(L(2026, 12, 14, 14), '00:00');
  assert.equal(sat, '2026-12-12');
  assert.equal(isDueOn(task, sat), false);
  assert.equal(openTasks([task], sat).length, 0);
  assert.equal(isDueOn(task, mon), true);
  assert.equal(currentPoints([task], mon), 1);
});

test('one-off tasks still grow next to a daily one', () => {
  let s = newState(L(2026, 12, 7, 9));
  s = addTask(s, { title: 'Once', size: 'small' }, L(2026, 12, 7, 9), 'o');
  s = addTask(s, { title: 'Daily', size: 'small', repeat: 'daily' }, L(2026, 12, 7, 9), 'd');
  const r = resolveBedtimes(s, L(2026, 12, 8, 9));
  assert.equal(r.fresh[0].points, 2);
  assert.equal(r.state.tasks.find((t) => t.id === 'o').size, 'big');
  assert.equal(r.state.tasks.find((t) => t.id === 'd').size, 'small');
});

test('repeat must be once, daily or weekdays', () => {
  assert.throws(() => addTask(newState(0), { title: 'x', size: 'small', repeat: 'hourly' }, 0, 'x'));
});

test('kaomojiFor: a tier face, stable for the same night', () => {
  for (const tier of TIERS) {
    const a = kaomojiFor(tier.id, '2026-12-07');
    assert.ok(tier.faces.includes(a));
    assert.equal(kaomojiFor(tier.id, '2026-12-07'), a);
  }
  const seen = new Set(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'].map((d) => kaomojiFor('okay', d)));
  assert.ok(seen.size > 1, 'different nights should vary');
});
