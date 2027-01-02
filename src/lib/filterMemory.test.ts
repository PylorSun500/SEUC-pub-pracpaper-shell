import { afterEach, describe, expect, it } from 'vitest'
import { recallSubjectFilters, rememberSubjectFilters, resetFilterMemory } from './filterMemory'

afterEach(() => {
  resetFilterMemory()
})

describe('per-subject filter memory', () => {
  it('restores a subject filters after switching away and back', () => {
    rememberSubjectFilters('it', { selectedTypes: ['single', 'fill'], statusFilter: 'wrong' })
    rememberSubjectFilters('english', { selectedTypes: [], statusFilter: 'unseen' })
    expect(recallSubjectFilters('it')).toEqual({
      selectedTypes: ['single', 'fill'],
      statusFilter: 'wrong',
    })
    expect(recallSubjectFilters('english')).toEqual({
      selectedTypes: [],
      statusFilter: 'unseen',
    })
    expect(recallSubjectFilters('politics')).toEqual({
      selectedTypes: [],
      statusFilter: 'all',
    })
  })
})
