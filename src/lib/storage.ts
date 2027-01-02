import { normalizePracticeMode, type AppSettings, type ProgressState, type SyncMeta } from '../types'
import {
  IDLE_SESSION,
  reducePracticeSession,
  type PracticeSessionState,
} from './practiceSessionMachine'
import { DEFAULT_SUBJECT, defaultSubjectRepos, SUBJECTS, type SubjectId } from './subjects'

const SETTINGS_KEY = 'quiz-practice-settings'
const SUBJECT_KEY = 'quiz-practice-subject'
const LEGACY_PROGRESS_KEY = 'quiz-practice-progress'
const LEGACY_SYNC_KEY = 'quiz-practice-sync'
const LEGACY_TREE_KEY = 'quiz-practice-chapter-tree'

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
  shuffleOptions: false,
  token: '',
  subjects: defaultSubjectRepos(),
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

function progressKey(subject: SubjectId): string {
  return `quiz-practice-progress:${subject}`
}
function syncKey(subject: SubjectId): string {
  return `quiz-practice-sync:${subject}`
}
function treeKey(subject: SubjectId): string {
  return `quiz-practice-chapter-tree:${subject}`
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

export function migrateLegacyStorage(): void {
  if (!localStorage.getItem(progressKey('it')) && localStorage.getItem(LEGACY_PROGRESS_KEY)) {
    localStorage.setItem(progressKey('it'), localStorage.getItem(LEGACY_PROGRESS_KEY)!)
  }
  if (!localStorage.getItem(syncKey('it')) && localStorage.getItem(LEGACY_SYNC_KEY)) {
    localStorage.setItem(syncKey('it'), localStorage.getItem(LEGACY_SYNC_KEY)!)
  }
  if (!localStorage.getItem(treeKey('it')) && localStorage.getItem(LEGACY_TREE_KEY)) {
    localStorage.setItem(treeKey('it'), localStorage.getItem(LEGACY_TREE_KEY)!)
  }
}

export function loadSubjectId(): SubjectId {
  const raw = localStorage.getItem(SUBJECT_KEY)
  return SUBJECTS.some((item) => item.id === raw) ? (raw as SubjectId) : DEFAULT_SUBJECT
}

export function saveSubjectId(subject: SubjectId): void {
  localStorage.setItem(SUBJECT_KEY, subject)
}

export function loadSettings(): AppSettings {
  migrateLegacyStorage()
  const stored = readJson<AppSettings & { repo?: { owner?: string; repo?: string; branch?: string; basePath?: string; token?: string } }>(
    SETTINGS_KEY,
    DEFAULT_SETTINGS,
  )
  const subjects = defaultSubjectRepos()
  for (const subject of SUBJECTS) {
    const incoming = stored.subjects?.[subject.id]
    if (incoming) {
      subjects[subject.id] = {
        ...subjects[subject.id],
        ...incoming,
        includes: incoming.includes?.length ? incoming.includes : subjects[subject.id].includes,
        excludes: incoming.excludes ?? subjects[subject.id].excludes,
      }
    }
  }
  if (stored.repo) {
    subjects.it = {
      ...subjects.it,
      owner: stored.repo.owner ?? subjects.it.owner,
      repo: stored.repo.repo ?? subjects.it.repo,
      branch: stored.repo.branch ?? subjects.it.branch,
      includes: stored.repo.basePath ? [stored.repo.basePath] : subjects.it.includes,
      treeRoot: stored.repo.basePath ?? subjects.it.treeRoot,
    }
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    token: stored.token || stored.repo?.token || '',
    subjects,
  }
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

function sessionKey(subject: SubjectId): string {
  return `quiz-practice-session:${subject}`
}

export function loadPracticeSession(subject: SubjectId): PracticeSessionState {
  try {
    const raw = localStorage.getItem(sessionKey(subject))
    if (!raw) return IDLE_SESSION
    const stored = JSON.parse(raw) as PracticeSessionState
    if (stored.status !== 'active' && stored.status !== 'paused' && stored.status !== 'idle') return IDLE_SESSION
    if (!stored.snapshot) return IDLE_SESSION
    return {
      ...stored,
      snapshot: { ...stored.snapshot, mode: normalizePracticeMode(stored.snapshot.mode) },
    }
  } catch {
    return IDLE_SESSION
  }
}

export function hydratePracticeSession(subject: SubjectId): PracticeSessionState {
  const hydrated = reducePracticeSession(IDLE_SESSION, {
    type: 'HYDRATE_ON_LAUNCH',
    stored: loadPracticeSession(subject),
  })
  savePracticeSession(subject, hydrated)
  return hydrated
}

export function savePracticeSession(subject: SubjectId, state: PracticeSessionState): void {
  if (state.status === 'idle' || !state.snapshot) {
    localStorage.removeItem(sessionKey(subject))
    return
  }
  localStorage.setItem(sessionKey(subject), JSON.stringify(state))
}

export function repoForSubject(settings: AppSettings, subject: SubjectId) {
  const defaults = defaultSubjectRepos()[subject]
  const repo = settings.subjects[subject] ?? defaults
  return {
    ...repo,
    branch: repo.branch.trim() || defaults.branch,
    token: settings.token,
  }
}

export function loadProgress(subject: SubjectId): ProgressState {
  migrateLegacyStorage()
  const stored = readJson<ProgressState>(progressKey(subject), EMPTY_PROGRESS)
  return {
    records: stored.records ?? {},
    wrongIds: stored.wrongIds ?? [],
    bookmarkIds: stored.bookmarkIds ?? [],
    masteredIds: stored.masteredIds ?? [],
  }
}

export function saveProgress(subject: SubjectId, progress: ProgressState): void {
  localStorage.setItem(progressKey(subject), JSON.stringify(progress))
}

export function loadSyncMeta(subject: SubjectId): SyncMeta {
  migrateLegacyStorage()
  return readJson<SyncMeta>(syncKey(subject), EMPTY_SYNC)
}

export function saveSyncMeta(subject: SubjectId, meta: SyncMeta): void {
  localStorage.setItem(syncKey(subject), JSON.stringify(meta))
}

export function loadChapterTreePrefs(subject: SubjectId): ChapterTreePrefs {
  migrateLegacyStorage()
  const stored = readJson<ChapterTreePrefs>(treeKey(subject), EMPTY_TREE_PREFS)
  return {
    expanded: Array.isArray(stored.expanded) ? stored.expanded : null,
    selected: Array.isArray(stored.selected) ? stored.selected : [],
  }
}

export function saveChapterTreePrefs(subject: SubjectId, prefs: ChapterTreePrefs): void {
  localStorage.setItem(treeKey(subject), JSON.stringify(prefs))
}

export function exportBackup(
  settings: AppSettings,
  progressBySubject: Record<string, ProgressState>,
): string {
  return JSON.stringify(
    {
      version: 2,
      exportedAt: new Date().toISOString(),
      settings: {
        ...settings,
        token: '',
      },
      progressBySubject,
    },
    null,
    2,
  )
}

export function importBackup(raw: string): {
  settings?: AppSettings
  progress?: ProgressState
  progressBySubject?: Record<string, ProgressState>
} {
  const data = JSON.parse(raw) as {
    settings?: AppSettings
    progress?: ProgressState
    progressBySubject?: Record<string, ProgressState>
  }
  return {
    settings: data.settings,
    progress: data.progress,
    progressBySubject: data.progressBySubject,
  }
}

export function toggleId(list: string[], id: string, on: boolean): string[] {
  const set = new Set(list)
  if (on) set.add(id)
  else set.delete(id)
  return [...set]
}
