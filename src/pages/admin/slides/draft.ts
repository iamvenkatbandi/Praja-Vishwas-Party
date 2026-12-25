import type { Presentation } from "./files";

/* The presentation being worked on, kept in this browser (IndexedDB, because pictures are too big for localStorage). */

let db: Promise<IDBDatabase> | null = null;
const open = () =>
  (db ??= new Promise((resolve, reject) => {
    const r = indexedDB.open("pvp-presentation", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("draft");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }));

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const s = (await open()).transaction("draft", mode).objectStore("draft");
  return new Promise((resolve, reject) => {
    const r = fn(s);
    r.onsuccess = () => resolve(r.result as T);
    r.onerror = () => reject(r.error);
  });
}

// One draft for each person who signs in on this computer.
export const loadDraft = (user: string) => run<Presentation | undefined>("readonly", (s) => s.get(user));
export const saveDraft = (user: string, p: Presentation) => run<void>("readwrite", (s) => s.put(p, user));
