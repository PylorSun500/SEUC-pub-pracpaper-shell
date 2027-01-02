import { describe, expect, it } from 'vitest'
import { normalizePracticeMode } from '../types'
import type { ProgressState, Question } from '../types'
import { buildHomePracticePool, sessionWrongQuestions } from './practicePool'

function question(id: string, filePath: string, type: Question['type'] = 'single'): Question {
  return {
    id,
    filePath,
    chapter: filePath,
    section: filePath,
    sectionTitle: filePath,
    type,
    number: 1,
    answerKey: id,
    stem: id,
    options: [],
    blanks: 0,
    steps: [],
  }
}

const questions = [
  question('a-single', '章一/a.md', 'single'),
  question('a-multi', '章一/a.md', 'multiple'),
  question('b-single', '章二/b.md', 'single'),
  question('b-judge', '章二/b.md', 'judge'),
]

const progress: Pick<ProgressState, 'records' | 'wrongIds' | 'bookmarkIds'> = {
  records: {
    'a-single': { questionId: 'a-single', given: 'A', correct: false, selfGraded: false, at: 1 },
    'b-single': { questionId: 'b-single', given: 'A', correct: false, selfGraded: false, at: 1 },
    'a-multi': { questionId: 'a-multi', given: 'AB', correct: true, selfGraded: false, at: 1 },
  },
  wrongIds: ['a-single', 'b-single', 'b-judge'],
  bookmarkIds: ['a-single', 'b-judge'],
}

describe('home practice pool', () => {
  it('keeps wrong-status questions inside the selected chapter and type', () => {
    const pool = buildHomePracticePool(questions, {
      subject: 'it',
      selectedPaths: ['章一/a.md'],
      selectedTypes: ['single'],
      statusFilter: 'wrong',
      progress,
    })
    expect(pool.map((item) => item.id)).toEqual(['a-single'])
  })

  it('intersects bookmarked status with the current chapter scope', () => {
    const pool = buildHomePracticePool(questions, {
      subject: 'it',
      selectedPaths: ['章二/b.md'],
      selectedTypes: [],
      statusFilter: 'bookmarked',
      progress,
    })
    expect(pool.map((item) => item.id)).toEqual(['b-judge'])
  })
})

describe('legacy practice mode', () => {
  it('falls back to sequential when persisted state still says wrong', () => {
    expect(normalizePracticeMode('wrong')).toBe('sequential')
    expect(normalizePracticeMode('shuffled')).toBe('shuffled')
    expect(normalizePracticeMode('study')).toBe('study')
  })
})

describe('summary wrong retry', () => {
  it('returns only questions answered wrong in the finished session', () => {
    const session = [questions[0]!, questions[1]!, questions[2]!]
    const retry = sessionWrongQuestions(
      session,
      {
        'a-single': { given: 'A', revealed: true, correct: false },
        'a-multi': { given: 'AB', revealed: true, correct: true },
        'b-single': { given: 'C', revealed: true, correct: false },
      },
      questions,
    )
    expect(retry.map((item) => item.id)).toEqual(['a-single', 'b-single'])
  })
})
