import type { Question, QuestionOption } from '../types'
import { shuffle } from './bank'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

function remapAnswer(answer: string | undefined, keyMap: Map<string, string>): string | undefined {
  if (!answer) return answer
  const letters = answer.toUpperCase().replace(/[^A-Z]/g, '')
  if (!letters || [...letters].some((letter) => !keyMap.has(letter))) return answer
  return [...letters]
    .map((letter) => keyMap.get(letter)!)
    .sort()
    .join('')
}

export function shuffleQuestionOptions(question: Question, random: () => number = Math.random): Question {
  if (question.options.length <= 1) return question

  const shuffled = shuffleWith(question.options, random)
  const keyMap = new Map<string, string>()
  const options: QuestionOption[] = shuffled.map((option, index) => {
    const nextKey = LETTERS[index] ?? option.key
    keyMap.set(option.key.toUpperCase(), nextKey)
    return { key: nextKey, text: option.text }
  })

  return {
    ...question,
    options,
    answer: remapAnswer(question.answer, keyMap),
  }
}

export function shuffleSessionOptions(questions: Question[], enabled: boolean, random: () => number = Math.random): Question[] {
  if (!enabled) return questions.map((question) => ({ ...question, options: question.options.map((option) => ({ ...option })) }))
  return questions.map((question) => shuffleQuestionOptions(question, random))
}

function shuffleWith<T>(items: T[], random: () => number): T[] {
  if (random === Math.random) return shuffle(items)
  const next = [...items]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    const current = next[i]!
    next[i] = next[j]!
    next[j] = current
  }
  return next
}
