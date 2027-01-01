import { describe, expect, it } from 'vitest'
import type { Question } from '../types'
import { blanksForQuestion } from './fillBlanks'

function fill(blanks: number): Question {
  return {
    id: 'fill-1',
    filePath: 'a.md',
    chapter: '章',
    section: '节',
    sectionTitle: '节',
    type: 'fill',
    number: 1,
    answerKey: '填1',
    stem: '填空',
    options: [],
    blanks,
    steps: [],
  }
}

describe('fill blank inputs', () => {
  it('creates one empty input for a first fill question with one blank', () => {
    expect(blanksForQuestion(fill(1), [])).toEqual([''])
  })

  it('creates one empty input per blank for a first fill question with multiple blanks', () => {
    expect(blanksForQuestion(fill(2), [])).toEqual(['', ''])
  })

  it('keeps saved blank values when resuming a fill question', () => {
    expect(blanksForQuestion(fill(2), ['广域网', ''])).toEqual(['广域网', ''])
  })

  it('rebuilds blank inputs when moving to another fill question', () => {
    expect(blanksForQuestion(fill(2), [''])).toEqual(['', ''])
  })
})
