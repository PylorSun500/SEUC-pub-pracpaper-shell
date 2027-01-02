import { describe, expect, it } from 'vitest'
import type { Question } from '../types'
import { chapterMissBreakdown } from './summaryReview'

function question(id: string, chapter: string): Question {
  return {
    id,
    filePath: `${chapter}.md`,
    chapter,
    section: chapter,
    sectionTitle: chapter,
    type: 'single',
    number: 1,
    answerKey: id,
    stem: id,
    options: [],
    blanks: 0,
    steps: [],
  }
}

describe('summary chapter misses', () => {
  it('counts only revealed wrong answers, grouped by chapter', () => {
    const questions = [question('a', '第一章'), question('b', '第一章'), question('c', '第二章')]
    expect(
      chapterMissBreakdown(questions, {
        a: { given: 'A', revealed: true, correct: false },
        b: { given: 'B', revealed: true, correct: true },
        c: { given: 'C', revealed: true, correct: false },
      }),
    ).toEqual([
      { chapter: '第一章', wrong: 1 },
      { chapter: '第二章', wrong: 1 },
    ])
  })
})
