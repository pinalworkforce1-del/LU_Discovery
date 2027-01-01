// Three-way merge for private Discovery snapshots. A conflict never returns a partial snapshot.
// The caller must still apply an atomic revision check when writing to the record.
const MISSING = Symbol('missing');
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
const isRecord = value => value !== MISSING && value !== null && typeof value === 'object' && !Array.isArray(value);

function equal(a, b) {
  if (a === b) return true;
  if (a === MISSING || b === MISSING || a === null || b === null || typeof a !== typeof b) return false;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => equal(x, b[i]));
  if (!isRecord(a) || !isRecord(b)) return false;
  const ak = Object.keys(a).sort(), bk = Object.keys(b).sort();
  return ak.length === bk.length && ak.every((k, i) => k === bk[i] && equal(a[k], b[k]));
}
function validate(value, depth = 0, budget = {left: 100000}) {
  if (--budget.left < 0 || depth > 64) throw new Error('Invalid snapshot structure');
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value)) return;
  if (Array.isArray(value)) { for (const item of value) validate(item, depth + 1, budget); return; }
  if (!isRecord(value) || Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) throw new Error('Invalid snapshot structure');
  for (const key of Object.keys(value)) { if (forbidden.has(key)) throw new Error('Invalid snapshot field'); validate(value[key], depth + 1, budget); }
}
function valueAt(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : MISSING; }
function clone(value) { return value === MISSING ? MISSING : structuredClone(value); }
function walk(base, remote, local, path, conflicts) {
  if (equal(remote, local)) return clone(remote);
  if (equal(remote, base)) return clone(local);
  if (equal(local, base)) return clone(remote);
  const baseObject = base === MISSING ? {} : base;
  if (isRecord(baseObject) && isRecord(remote) && isRecord(local)) {
    const out = Object.create(null);
    for (const key of new Set([...Object.keys(baseObject), ...Object.keys(remote), ...Object.keys(local)])) {
      const merged = walk(valueAt(baseObject, key), valueAt(remote, key), valueAt(local, key), [...path, key], conflicts);
      if (merged !== MISSING) out[key] = merged;
    }
    return out;
  }
  conflicts.push(path.join('.'));
  return MISSING;
}
export function mergePrivateSnapshot(base, remote, local) {
  for (const snapshot of [base, remote, local]) {
    if (!isRecord(snapshot)) throw new Error('Snapshot must be an object');
    validate(snapshot);
  }
  const conflicts = [];
  const value = walk(base, remote, local, [], conflicts);
  return conflicts.length ? {ok: false, conflicts} : {ok: true, snapshot: value};
}

// Read, merge, and compare-and-swap. saveIfRevision must atomically reject stale revisions.
// Never report success on a rejected or unconfirmed write; callers retain their local draft.
export async function savePrivateSnapshot({base, local, load, saveIfRevision, attempts = 3}) {
  if (typeof load !== 'function' || typeof saveIfRevision !== 'function' || !Number.isInteger(attempts) || attempts < 1 || attempts > 10) throw new Error('Invalid save configuration');
  for (let i = 0; i < attempts; i++) {
    const current = await load();
    if (!current || !Object.prototype.hasOwnProperty.call(current, 'revision') || !isRecord(current.snapshot)) throw new Error('Invalid saved snapshot');
    const merged = mergePrivateSnapshot(base, current.snapshot, local);
    if (!merged.ok) return {ok: false, reason: 'conflict', conflicts: merged.conflicts};
    const result = await saveIfRevision(current.revision, merged.snapshot);
    if (result?.ok === true && result.revision !== null && result.revision !== undefined) return {ok: true, revision: result.revision, snapshot: merged.snapshot};
    if (result?.reason !== 'stale') throw new Error('Private snapshot save not confirmed');
  }
  return {ok: false, reason: 'retry', conflicts: []};
}
