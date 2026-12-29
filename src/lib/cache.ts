import type { CachedFile } from '../types'
import type { SubjectId } from './subjects'

const STORE = 'files'
const VERSION = 1

function dbName(subject: SubjectId): string {
  return subject === 'it' ? 'quiz-practice-cache' : `quiz-practice-cache-${subject}`
}

function openDb(subject: SubjectId): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName(subject), VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'path' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('无法读取题目'))
  })
}

function withStore<T>(
  subject: SubjectId,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDb(subject).then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const request = run(tx.objectStore(STORE))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error('无法读取题目'))
      }),
  )
}

export async function readCachedFile(subject: SubjectId, path: string): Promise<CachedFile | undefined> {
  return withStore(subject, 'readonly', (store) => store.get(path))
}

export async function writeCachedFile(subject: SubjectId, file: CachedFile): Promise<void> {
  await withStore(subject, 'readwrite', (store) => store.put(file))
}

export async function readAllCachedFiles(subject: SubjectId): Promise<CachedFile[]> {
  return withStore(subject, 'readonly', (store) => store.getAll())
}

export async function deleteCachedFile(subject: SubjectId, path: string): Promise<void> {
  await withStore(subject, 'readwrite', (store) => store.delete(path))
}

export async function clearFileCache(subject: SubjectId): Promise<void> {
  await withStore(subject, 'readwrite', (store) => store.clear())
}
