import { describe, expect, it } from 'vitest'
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

describe('home wrong practice pool', () => {
  it('keeps wrong questions inside the selected chapter and type', () => {
    const pool = buildHomePracticePool(questions, {
      mode: 'wrong',
      subject: 'it',
      selectedPaths: ['章一/a.md'],
      selectedTypes: ['single'],
      statusFilter: 'all',
      progress,
    })
    expect(pool.map((item) => item.id)).toEqual(['a-single'])
  })

  it('still finds wrong questions when the status filter is unseen', () => {
    const pool = buildHomePracticePool(questions, {
      mode: 'wrong',
      subject: 'it',
      selectedPaths: ['章一/a.md'],
      selectedTypes: ['single'],
      statusFilter: 'unseen',
      progress,
    })
    expect(pool.map((item) => item.id)).toEqual(['a-single'])
  })

  it('intersects wrong questions with the bookmarked status filter', () => {
    const pool = buildHomePracticePool(questions, {
      mode: 'wrong',
      subject: 'it',
      selectedPaths: [],
      selectedTypes: [],
      statusFilter: 'bookmarked',
      progress,
    })
    expect(pool.map((item) => item.id)).toEqual(['a-single', 'b-judge'])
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
