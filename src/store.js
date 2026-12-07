// Save/load the game in this browser's localStorage. Never throws: storage can be
// blocked (private mode) or full, and the app must still run for the session.
import { newState } from './engine.js';

const KEY = 'pea-princess:v1';
const CORRUPT_KEY = 'pea-princess:corrupt-backup';

function valid(s) {
  return (
    s && s.version === 1 && Array.isArray(s.tasks) && Array.isArray(s.nights) &&
    s.settings && typeof s.settings.bedtime === 'string' && Number.isFinite(s.lastResolvedAt)
  );
}

/** @returns {{state: object, persistent: boolean, recovered: boolean}} */
export function load(now) {
  let raw;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return { state: newState(now), persistent: false, recovered: false };
  }
  if (!raw) return { state: newState(now), persistent: true, recovered: false };
  try {
    const s = JSON.parse(raw);
    if (valid(s)) return { state: s, persistent: true, recovered: false };
  } catch { /* fall through */ }
  // Unreadable data: keep a copy so nothing is silently lost, then start fresh.
  try { localStorage.setItem(CORRUPT_KEY, raw); } catch { /* ignore */ }
  return { state: newState(now), persistent: true, recovered: true };
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function newId() {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}
