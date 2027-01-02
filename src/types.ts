export type QuestionType = 'single' | 'multiple' | 'judge' | 'fill' | 'practical'

export type PracticalMode = 'choice' | 'order' | 'open'

export type QuestionOption = {
  key: string
  text: string
}

export type Question = {
  id: string
  filePath: string
  chapter: string
  section: string
  sectionTitle: string
  type: QuestionType
  number: number
  answerKey: string
  stem: string
  options: QuestionOption[]
  blanks: number
  caseGroup?: string
  caseContext?: string
  steps: string[]
  practicalMode?: PracticalMode
  answer?: string
  explanation?: string
  tag?: string
}

export type ParseWarning = {
  filePath: string
  message: string
}

export type ParsedFile = {
  path: string
  sha?: string
  chapter: string
  section: string
  title: string
  questions: Question[]
  warnings: ParseWarning[]
}

export type ThemeMode = 'system' | 'light' | 'dark'
export type FeedbackMode = 'instant' | 'submit'
export type SourceMode = 'demo' | 'github'
export type PracticeMode = 'sequential' | 'shuffled' | 'study'

export function normalizePracticeMode(mode: string | undefined): PracticeMode {
  if (mode === 'shuffled' || mode === 'study') return mode
  return 'sequential'
}
export type StatusFilter = 'all' | 'unseen' | 'wrong' | 'bookmarked'

export type RepoSettings = {
  owner: string
  repo: string
  branch: string
  includes: string[]
  excludes: string[]
  treeRoot: string
  token: string
}

export type AppSettings = {
  source: SourceMode
  theme: ThemeMode
  feedbackMode: FeedbackMode
  shuffleOptions: boolean
  token: string
  subjects: Record<string, Omit<RepoSettings, 'token'>>
}

export type AnswerRecord = {
  questionId: string
  given: string
  correct: boolean
  selfGraded: boolean
  at: number
}

export type ProgressState = {
  records: Record<string, AnswerRecord>
  wrongIds: string[]
  bookmarkIds: string[]
  masteredIds: string[]
}

export type SyncMeta = {
  lastSyncedAt: number | null
  fileCount: number
  questionCount: number
  status: 'idle' | 'syncing' | 'error'
  message: string
}

export type CachedFile = {
  path: string
  sha: string
  parsed: ParsedFile
  fetchedAt: number
}

export const DEFAULT_REPO: RepoSettings = {
  owner: 'PylorSun500',
  repo: 'SEUC-Computer-Science',
  branch: 'main',
  includes: ['-1x计算机学科错题/markdown'],
  excludes: [],
  treeRoot: '-1x计算机学科错题/markdown',
  token: '',
}

export const TYPE_LABEL: Record<QuestionType, string> = {
  single: '单选',
  multiple: '多选',
  judge: '判断',
  fill: '填空',
  practical: '操作',
}

export const TYPE_PREFIX: Record<QuestionType, string> = {
  single: '选',
  multiple: '多',
  judge: '判',
  fill: '填',
  practical: '操',
}
