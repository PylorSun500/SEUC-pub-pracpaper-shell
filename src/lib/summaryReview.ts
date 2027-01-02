import type { Question } from '../types'
import type { SessionAnswer } from './practiceSessionMachine'

export type ChapterMiss = {
  chapter: string
  wrong: number
}

export function chapterMissBreakdown(
  questions: Question[],
  answers: Record<string, SessionAnswer>,
): ChapterMiss[] {
  const counts = new Map<string, number>()
  for (const question of questions) {
    const answer = answers[question.id]
    if (!answer?.revealed || answer.correct !== false) continue
    counts.set(question.chapter, (counts.get(question.chapter) ?? 0) + 1)
  }
  return [...counts.entries()].map(([chapter, wrong]) => ({ chapter, wrong }))
}
