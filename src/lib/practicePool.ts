import type { PracticeMode, ProgressState, Question, QuestionType, StatusFilter } from '../types'
import { typeFiltersFor, type SubjectId } from './subjects'
import type { SessionAnswer } from './practiceSessionMachine'

export function questionInChapterScope(question: Question, selectedPaths: string[]): boolean {
  return selectedPaths.length === 0 || selectedPaths.includes(question.filePath)
}

export function activeTypeFilters(subject: SubjectId, selectedTypes: QuestionType[]): QuestionType[] {
  return selectedTypes.filter((type) => typeFiltersFor(subject).includes(type))
}

export function buildHomePracticePool(
  questions: Question[],
  options: {
    mode: PracticeMode
    subject: SubjectId
    selectedPaths: string[]
    selectedTypes: QuestionType[]
    statusFilter: StatusFilter
    progress: Pick<ProgressState, 'records' | 'wrongIds' | 'bookmarkIds'>
  },
): Question[] {
  const types = activeTypeFilters(options.subject, options.selectedTypes)
  return questions.filter((question) => {
    if (!questionInChapterScope(question, options.selectedPaths)) return false
    if (types.length && !types.includes(question.type)) return false

    if (options.mode === 'wrong') {
      if (!options.progress.wrongIds.includes(question.id)) return false
      if (options.statusFilter === 'bookmarked' && !options.progress.bookmarkIds.includes(question.id)) return false
      return true
    }

    if (options.statusFilter === 'unseen' && options.progress.records[question.id]) return false
    if (options.statusFilter === 'wrong' && !options.progress.wrongIds.includes(question.id)) return false
    if (options.statusFilter === 'bookmarked' && !options.progress.bookmarkIds.includes(question.id)) return false
    return true
  })
}

export function sessionWrongQuestions(
  sessionQuestions: Question[],
  answers: Record<string, SessionAnswer>,
  bankQuestions: Question[],
): Question[] {
  const bankById = new Map(bankQuestions.map((question) => [question.id, question]))
  return sessionQuestions
    .filter((question) => answers[question.id]?.revealed && answers[question.id]?.correct === false)
    .map((question) => bankById.get(question.id) ?? question)
}
