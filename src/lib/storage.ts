import type { AppSettings, ProgressState, SyncMeta } from '../types'
import { DEFAULT_REPO } from '../types'

const SETTINGS_KEY = 'quiz-practice-settings'
const PROGRESS_KEY = 'quiz-practice-progress'
const SYNC_KEY = 'quiz-practice-sync'
const TREE_KEY = 'quiz-practice-chapter-tree'

export type ChapterTreePrefs = {
  expanded: string[] | null
  selected: string[]
}

export const EMPTY_TREE_PREFS: ChapterTreePrefs = {
  expanded: null,
  selected: [],
}

export const DEFAULT_SETTINGS: AppSettings = {
  source: 'demo',
  theme: 'system',
  feedbackMode: 'instant',
  repo: { ...DEFAULT_REPO },
}

export const EMPTY_PROGRESS: ProgressState = {
  records: {},
  wrongIds: [],
  bookmarkIds: [],
  masteredIds: [],
}

export const EMPTY_SYNC: SyncMeta = {
  lastSyncedAt: null,
  fileCount: 0,
  questionCount: 0,
  status: 'idle',
  message: '',
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...JSON.parse(raw) } as T
  } catch {
    return fallback
  }
}

export function loadSettings(): AppSettings {
  const stored = readJson<AppSettings>(SETTINGS_KEY, DEFAULT_SETTINGS)
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    repo: { ...DEFAULT_REPO, ...stored.repo },
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

export function loadProgress(): ProgressState {
  const stored = readJson<ProgressState>(PROGRESS_KEY, EMPTY_PROGRESS)
  return {
    records: stored.records ?? {},
    wrongIds: stored.wrongIds ?? [],
    bookmarkIds: stored.bookmarkIds ?? [],
    masteredIds: stored.masteredIds ?? [],
  }
}

export function saveProgress(progress: ProgressState): void {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress))
}

export function loadSyncMeta(): SyncMeta {
  return readJson<SyncMeta>(SYNC_KEY, EMPTY_SYNC)
}

export function saveSyncMeta(meta: SyncMeta): void {
  localStorage.setItem(SYNC_KEY, JSON.stringify(meta))
}

export function loadChapterTreePrefs(): ChapterTreePrefs {
  const stored = readJson<ChapterTreePrefs>(TREE_KEY, EMPTY_TREE_PREFS)
  return {
    expanded: Array.isArray(stored.expanded) ? stored.expanded : null,
    selected: Array.isArray(stored.selected) ? stored.selected : [],
  }
}

export function saveChapterTreePrefs(prefs: ChapterTreePrefs): void {
  localStorage.setItem(TREE_KEY, JSON.stringify(prefs))
}

export function exportBackup(settings: AppSettings, progress: ProgressState): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: {
        ...settings,
        repo: { ...settings.repo, token: '' },
      },
      progress,
    },
    null,
    2,
  )
}

export function importBackup(raw: string): { settings?: AppSettings; progress?: ProgressState } {
  const data = JSON.parse(raw) as {
    settings?: AppSettings
    progress?: ProgressState
  }
  return {
    settings: data.settings,
    progress: data.progress,
  }
}

export function toggleId(list: string[], id: string, on: boolean): string[] {
  const set = new Set(list)
  if (on) set.add(id)
  else set.delete(id)
  return [...set]
}
