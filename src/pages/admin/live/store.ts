import type { Show } from "./types";

/* Scenes and their pictures, slides and videos, kept in this browser (IndexedDB). Nothing here is sent to the server. */

let db: Promise<IDBDatabase> | null = null;
function open() {
  return (db ??= new Promise((resolve, reject) => {
    const r = indexedDB.open("pvp-live", 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("files");
      r.result.createObjectStore("shows");
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }));
}
async function run<T>(store: "files" | "shows", mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await open()).transaction(store, mode);
  return new Promise((resolve, reject) => {
    const r = fn(t.objectStore(store));
    t.oncomplete = () => resolve(r.result);
    t.onabort = t.onerror = () => reject(t.error ?? r.error);
  });
}

export const loadShow = (user: string) => run<Show | undefined>("shows", "readonly", (s) => s.get(user));
export const saveShow = (user: string, show: Show) => run("shows", "readwrite", (s) => s.put(show, user));
export const findFile = (key: string) => run<Blob | undefined>("files", "readonly", (s) => s.get(key));

/** File keys begin with the user's id, so that two people on one computer do not clear each other's files. */
export async function keepFile(user: string, file: Blob) {
  const key = `${user}:${crypto.randomUUID()}`;
  await run("files", "readwrite", (s) => s.put(file, key));
  return key;
}
/** Deletes the user's files that no scene uses any more. */
export async function tidyFiles(user: string, used: Set<string>) {
  const keys = await run("files", "readonly", (s) => s.getAllKeys());
  for (const k of keys as string[]) if (k.startsWith(`${user}:`) && !used.has(k)) await run("files", "readwrite", (s) => s.delete(k));
}
