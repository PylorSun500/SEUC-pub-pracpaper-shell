import type { CachedFile } from '../types'

const DB_NAME = 'quiz-practice-cache'
const STORE = 'files'
const VERSION = 1

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'path' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('无法打开本地缓存'))
  })
}

function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const request = run(tx.objectStore(STORE))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error('缓存读写失败'))
      }),
  )
}

export async function readCachedFile(path: string): Promise<CachedFile | undefined> {
  return withStore('readonly', (store) => store.get(path))
}

export async function writeCachedFile(file: CachedFile): Promise<void> {
  await withStore('readwrite', (store) => store.put(file))
}

export async function readAllCachedFiles(): Promise<CachedFile[]> {
  return withStore('readonly', (store) => store.getAll())
}

export async function deleteCachedFile(path: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(path))
}

export async function clearFileCache(): Promise<void> {
  await withStore('readwrite', (store) => store.clear())
}
