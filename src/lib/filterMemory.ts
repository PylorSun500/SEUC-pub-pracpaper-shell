import type { QuestionType, StatusFilter } from '../types'
import type { SubjectId } from './subjects'

export type SubjectFilters = {
  selectedTypes: QuestionType[]
  statusFilter: StatusFilter
}

const EMPTY_FILTERS: SubjectFilters = { selectedTypes: [], statusFilter: 'all' }
const memory = new Map<SubjectId, SubjectFilters>()

export function rememberSubjectFilters(subject: SubjectId, filters: SubjectFilters): void {
  memory.set(subject, {
    selectedTypes: [...filters.selectedTypes],
    statusFilter: filters.statusFilter,
  })
}

export function recallSubjectFilters(subject: SubjectId): SubjectFilters {
  const stored = memory.get(subject)
  if (!stored) return { selectedTypes: [], statusFilter: 'all' }
  return {
    selectedTypes: [...stored.selectedTypes],
    statusFilter: stored.statusFilter,
  }
}

export function resetFilterMemory(): void {
  memory.clear()
}

export { EMPTY_FILTERS }
