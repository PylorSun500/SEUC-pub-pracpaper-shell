import type { Question } from '../types'
import { splitBlanks } from './normalize'

export function blanksForQuestion(question: Question, saved: string[] = [], previousGiven = ''): string[] {
  if (question.type !== 'fill') return saved
  const count = Math.max(question.blanks, 1)
  if (saved.length === count) return saved
  if (previousGiven) {
    return splitBlanks(previousGiven).concat(Array(count).fill('')).slice(0, count)
  }
  return Array.from({ length: count }, () => '')
}
