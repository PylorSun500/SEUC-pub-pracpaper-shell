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

export function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Quota or private-mode failures must not escape React effects.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

export function normalizeProgress(value: unknown): ProgressState {
  const stored = isRecord(value) ? value : {}
  return {
    records: isRecord(stored.records) ? (stored.records as ProgressState['records']) : {},
    wrongIds: stringList(stored.wrongIds),
    bookmarkIds: stringList(stored.bookmarkIds),
    masteredIds: stringList(stored.masteredIds),
  }
}

export function normalizeSettings(input: unknown, token = ''): AppSettings {
  const stored = isRecord(input) ? input : {}
  const subjects = defaultSubjectRepos()
  const incomingSubjects = isRecord(stored.subjects) ? stored.subjects : {}
  for (const subject of SUBJECTS) {
    const incoming = incomingSubjects[subject.id]
    if (!isRecord(incoming)) continue
    subjects[subject.id] = {
      ...subjects[subject.id],
      owner: typeof incoming.owner === 'string' ? incoming.owner : subjects[subject.id].owner,
      repo: typeof incoming.repo === 'string' ? incoming.repo : subjects[subject.id].repo,
      branch: typeof incoming.branch === 'string' ? incoming.branch : subjects[subject.id].branch,
      treeRoot: typeof incoming.treeRoot === 'string' ? incoming.treeRoot : subjects[subject.id].treeRoot,
      includes: stringList(incoming.includes).length ? stringList(incoming.includes) : subjects[subject.id].includes,
      excludes: Array.isArray(incoming.excludes) ? stringList(incoming.excludes) : subjects[subject.id].excludes,
    }
  }
  const legacy = isRecord(stored.repo) ? stored.repo : null
  if (legacy) {
    subjects.it = {
      ...subjects.it,
      owner: typeof legacy.owner === 'string' ? legacy.owner : subjects.it.owner,
      repo: typeof legacy.repo === 'string' ? legacy.repo : subjects.it.repo,
      branch: typeof legacy.branch === 'string' ? legacy.branch : subjects.it.branch,
      includes: typeof legacy.basePath === 'string' && legacy.basePath ? [legacy.basePath] : subjects.it.includes,
      treeRoot: typeof legacy.basePath === 'string' && legacy.basePath ? legacy.basePath : subjects.it.treeRoot,
    }
  }
  const theme = stored.theme === 'light' || stored.theme === 'dark' || stored.theme === 'system' ? stored.theme : 'system'
  return {
    source: stored.source === 'github' ? 'github' : 'demo',
    theme,
    feedbackMode: stored.feedbackMode === 'submit' ? 'submit' : 'instant',
    shuffleOptions: stored.shuffleOptions === true,
    token,
    subjects,
  }
}

export function migrateLegacyStorage(): void {
  if (!localStorage.getItem(progressKey('it')) && localStorage.getItem(LEGACY_PROGRESS_KEY)) {
    safeSetItem(progressKey('it'), localStorage.getItem(LEGACY_PROGRESS_KEY)!)
  }
  if (!localStorage.getItem(syncKey('it')) && localStorage.getItem(LEGACY_SYNC_KEY)) {
    safeSetItem(syncKey('it'), localStorage.getItem(LEGACY_SYNC_KEY)!)
  }
  if (!localStorage.getItem(treeKey('it')) && localStorage.getItem(LEGACY_TREE_KEY)) {
    safeSetItem(treeKey('it'), localStorage.getItem(LEGACY_TREE_KEY)!)
  }
}

export function loadSubjectId(): SubjectId {
  const raw = localStorage.getItem(SUBJECT_KEY)
  return SUBJECTS.some((item) => item.id === raw) ? (raw as SubjectId) : DEFAULT_SUBJECT
}

export function saveSubjectId(subject: SubjectId): void {
  safeSetItem(SUBJECT_KEY, subject)
}

export function loadSettings(): AppSettings {
  migrateLegacyStorage()
  const stored = readJson<Record<string, unknown>>(SETTINGS_KEY, {})
  const legacyToken = isRecord(stored.repo) && typeof stored.repo.token === 'string' ? stored.repo.token : ''
  const token = typeof stored.token === 'string' && stored.token ? stored.token : legacyToken
  return normalizeSettings(stored, token)
}

export function saveSettings(settings: AppSettings): void {
  safeSetItem(SETTINGS_KEY, JSON.stringify(settings))
}

function sessionKey(subject: SubjectId): string {
  return `quiz-practice-session:${subject}`
}

export function loadPracticeSession(subject: SubjectId): PracticeSessionState {
  try {
    const raw = localStorage.getItem(sessionKey(subject))
    if (!raw) return IDLE_SESSION
    const stored = JSON.parse(raw) as PracticeSessionState
    if (stored.status !== 'active' && stored.status !== 'paused') return IDLE_SESSION
    const snapshot = stored.snapshot
    if (!snapshot || !Array.isArray(snapshot.questions) || snapshot.questions.length === 0) return IDLE_SESSION
    if (!isRecord(snapshot.answers)) return IDLE_SESSION
    const last = snapshot.questions.length - 1
    const rawIndex = typeof snapshot.index === 'number' && Number.isFinite(snapshot.index) ? Math.trunc(snapshot.index) : 0
    const index = Math.min(last, Math.max(0, rawIndex))
    return {
      status: stored.status,
      snapshot: {
        ...snapshot,
        index,
        mode: normalizePracticeMode(snapshot.mode),
        answers: snapshot.answers,
      },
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
  safeSetItem(sessionKey(subject), JSON.stringify(state))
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
  return normalizeProgress(readJson<unknown>(progressKey(subject), EMPTY_PROGRESS))
}

export function saveProgress(subject: SubjectId, progress: ProgressState): void {
  safeSetItem(progressKey(subject), JSON.stringify(normalizeProgress(progress)))
}

export function loadSyncMeta(subject: SubjectId): SyncMeta {
  migrateLegacyStorage()
  return readJson<SyncMeta>(syncKey(subject), EMPTY_SYNC)
}

export function saveSyncMeta(subject: SubjectId, meta: SyncMeta): void {
  safeSetItem(syncKey(subject), JSON.stringify(meta))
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
  safeSetItem(treeKey(subject), JSON.stringify(prefs))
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

export const MAX_BACKUP_BYTES = 5 * 1024 * 1024

export function importBackup(raw: string): {
  settings?: AppSettings
  progress?: ProgressState
  progressBySubject?: Record<string, ProgressState>
} {
  const data = JSON.parse(raw) as {
    settings?: unknown
    progress?: unknown
    progressBySubject?: unknown
  }
  if (!isRecord(data)) throw new Error('导入失败')
  const progressBySubject = isRecord(data.progressBySubject)
    ? Object.fromEntries(
        SUBJECTS.filter((item) => data.progressBySubject && isRecord(data.progressBySubject) && item.id in data.progressBySubject).map(
          (item) => [item.id, normalizeProgress((data.progressBySubject as Record<string, unknown>)[item.id])],
        ),
      )
    : undefined
  return {
    settings: data.settings === undefined ? undefined : normalizeSettings(data.settings, ''),
    progress: data.progress === undefined ? undefined : normalizeProgress(data.progress),
    progressBySubject: progressBySubject && Object.keys(progressBySubject).length ? progressBySubject : undefined,
  }
}

export function toggleId(list: string[], id: string, on: boolean): string[] {
  const set = new Set(list)
  if (on) set.add(id)
  else set.delete(id)
  return [...set]
}
