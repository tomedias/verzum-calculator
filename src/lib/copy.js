// A copy of the database rows kept in the browser (IndexedDB), so the page can start before the database answers.
// The copy is only a shortcut: nothing here ever rejects or throws, and a browser that blocks storage reads as empty.

const DB = "vz-data", STORE = "copy", KEY = "rows";
// IndexedDB can simply never answer, and the page's start must not wait on it
const TIMEOUT_MS = 3000;

// Opens the database, does one operation and closes it again, so two tabs never block each other.
// idb: undefined for the browser's own, read in here because a browser that blocks storage can throw on the name alone.
// Resolves { value } when the transaction has completed, null on any failure.
function run(idb, mode, operation) {
  return new Promise(resolve => {
    let db = null, done = false;
    const finish = result => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      db?.close();
      resolve(result);
    };
    const fail = () => finish(null);
    const timer = setTimeout(fail, TIMEOUT_MS);
    try {
      const open = (idb === undefined ? globalThis.indexedDB : idb).open(DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onerror = open.onblocked = fail;
      open.onsuccess = () => {
        // too late to be of use: a write now could put old rows over newer ones
        if (done) return open.result.close();
        try {
          db = open.result;
          const tx = db.transaction(STORE, mode), request = operation(tx.objectStore(STORE));
          tx.oncomplete = () => finish({ value: request.result });
          // a full disk aborts the transaction without the request itself failing
          tx.onabort = tx.onerror = fail;
        } catch { fail(); }
      };
    } catch { fail(); }
  });
}

export const readCopy = async idb =>
  (await run(idb, "readonly", s => s.get(KEY)))?.value ?? null;

export const writeCopy = async (value, idb) =>
  await run(idb, "readwrite", s => s.put(value, KEY)) !== null;

export const clearCopy = async idb => {
  await run(idb, "readwrite", s => s.delete(KEY));
};
