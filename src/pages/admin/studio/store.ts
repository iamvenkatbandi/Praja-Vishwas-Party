/* Voices, lip-synced clips and own footage, kept in this browser (IndexedDB) so nothing has to be made twice. */

/** The sound for one line, and the words it was made from. */
export type Take = { text: string; voice: string; source: "ai" | "own"; blob: Blob };
/** A lip-synced clip of the studio man, and the take it was made for. */
export type TalkClip = { take: Blob; blob: Blob };

let db: Promise<IDBDatabase> | null = null;
function open() {
  return (db ??= new Promise((resolve, reject) => {
    const r = indexedDB.open("pvp-video-studio", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }));
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const s = (await open()).transaction("files", mode).objectStore("files");
  return new Promise((resolve, reject) => {
    const r = fn(s);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export const keep = (key: string, value: Take | TalkClip | Blob) => run("readwrite", (s) => s.put(value, key));
export const drop = (key: string) => run("readwrite", (s) => s.delete(key));
export const find = <T,>(key: string) => run<T | undefined>("readonly", (s) => s.get(key) as IDBRequest<T | undefined>);
