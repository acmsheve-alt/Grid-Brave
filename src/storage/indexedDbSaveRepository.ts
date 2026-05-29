import type { SaveData } from "../game/types";
import type { SaveRepository } from "./saveRepository";

const DB_NAME = "grid-brave";
const STORE_NAME = "saves";
const SAVE_KEY = "main";

export class IndexedDbSaveRepository implements SaveRepository {
  async load(): Promise<SaveData | null> {
    const db = await openDatabase();
    return requestToPromise<SaveData | undefined>(db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(SAVE_KEY)).then(
      (result) => result ?? null
    );
  }

  async save(data: SaveData): Promise<void> {
    const db = await openDatabase();
    await requestToPromise(db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).put(data, SAVE_KEY));
  }

  async clear(): Promise<void> {
    const db = await openDatabase();
    await requestToPromise(db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).delete(SAVE_KEY));
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestToPromise<T = unknown>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
