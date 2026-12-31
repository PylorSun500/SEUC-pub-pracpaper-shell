import { describe, expect, it } from 'vitest'
import type { Question } from '../types'
import { gradeQuestion } from './grade'
import { shuffleQuestionOptions, shuffleSessionOptions } from './shuffleOptions'

function choice(overrides: Partial<Question> = {}): Question {
  return {
    id: 'q1',
    filePath: 'a.md',
    chapter: '章',
    section: '节',
    sectionTitle: '节',
    type: 'single',
    number: 1,
    answerKey: '选1',
    stem: '题',
    options: [
      { key: 'A', text: '甲' },
      { key: 'B', text: '乙' },
      { key: 'C', text: '丙' },
      { key: 'D', text: '丁' },
    ],
    blanks: 0,
    steps: [],
    answer: 'B',
    ...overrides,
  }
}

function sequence(values: number[]): () => number {
  let index = 0
  return () => values[index++] ?? 0
}

describe('shuffle options', () => {
  it('relabels a single-choice question and remaps the answer', () => {
    const shuffled = shuffleQuestionOptions(choice(), sequence([0, 0, 0]))
    expect(shuffled.options.map((option) => option.key)).toEqual(['A', 'B', 'C', 'D'])
    expect(shuffled.options.map((option) => option.text).sort()).toEqual(['丁', '丙', '乙', '甲'])
    const correct = shuffled.options.find((option) => option.text === '乙')
    expect(shuffled.answer).toBe(correct?.key)
    expect(gradeQuestion(shuffled, shuffled.answer ?? '').correct).toBe(true)
  })

  it('remaps a multi-choice answer to sorted new letters', () => {
    const shuffled = shuffleQuestionOptions(
      choice({ type: 'multiple', answer: 'ABD' }),
      sequence([0.9, 0.9, 0.9]),
    )
    const expected = ['甲', '乙', '丁']
      .map((text) => shuffled.options.find((option) => option.text === text)?.key)
      .sort()
      .join('')
    expect(shuffled.answer).toBe(expected)
    expect(gradeQuestion(shuffled, expected).correct).toBe(true)
  })

  it('leaves non-choice questions unchanged', () => {
    const judge = choice({ type: 'judge', options: [], answer: 'T' })
    expect(shuffleQuestionOptions(judge)).toEqual(judge)
    const fill = choice({ type: 'fill', options: [], answer: '广域网', blanks: 1 })
    expect(shuffleQuestionOptions(fill)).toBe(fill)
  })

  it('keeps every original option text exactly once', () => {
    const shuffled = shuffleSessionOptions([choice()], true, sequence([0.2, 0.4, 0.6]))
    expect(shuffled[0]?.options.map((option) => option.text).sort()).toEqual(['丁', '丙', '乙', '甲'])
    expect(new Set(shuffled[0]?.options.map((option) => option.key)).size).toBe(4)
  })
})
