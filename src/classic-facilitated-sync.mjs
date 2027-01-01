import {savePrivateSnapshot} from './classic-private-merge.mjs';

// Transport methods must operate only on the authenticated participant's private record.
// compareAndSwap must atomically enforce the server revision; a read-then-unconditional
// upsert is not a valid implementation. This module does not publish to a room channel.
export function createFacilitatedDiscoverySync({load, compareAndSwap, cache}) {
  if (typeof load !== 'function' || typeof compareAndSwap !== 'function' || typeof cache?.write !== 'function') throw new Error('Invalid private sync configuration');
  let base, blocked = false, ready = false, queue = Promise.resolve(), cacheQueue = Promise.resolve();
  return {
    async open() {
      if (ready) throw new Error('Sync is already open; resolve or reopen explicitly');
      const current = await load();
      if (!current || !Object.prototype.hasOwnProperty.call(current, 'revision') || !current.snapshot || typeof current.snapshot !== 'object' || Array.isArray(current.snapshot)) throw new Error('Unable to load private Discovery record');
      base = structuredClone(current.snapshot);
      ready = true; blocked = false;
      return {revision: current.revision, snapshot: structuredClone(base)};
    },
    save(snapshot) {
      const pending = structuredClone(snapshot);
      // Persist the newest edit immediately, even if an earlier network save is pending.
      // Serialize cache writes separately so an older draft cannot replace a newer one.
      const cached = cacheQueue.then(() => cache.write(pending));
      cacheQueue = cached.catch(() => {});
      const operation = queue.then(async () => {
        // A cache failure must not be reported as a save.
        await cached;
        if (!ready) return {ok: false, reason: 'not_ready'};
        if (blocked) return {ok: false, reason: 'resolution_required'};
        const outcome = await savePrivateSnapshot({base, local: pending, load, saveIfRevision: compareAndSwap});
        if (!outcome.ok) { blocked = true; return outcome; }
        // The UI may not yet contain independent remote edits from the merged result.
        // Compare its next edit against the last snapshot it actually submitted,
        // otherwise queued local snapshots could erase those unseen remote edits.
        base = structuredClone(pending);
        return outcome;
      });
      // A failed save must not break serialization of later explicit attempts.
      queue = operation.catch(() => {});
      return operation;
    },
  };
}
