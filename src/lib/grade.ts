import type { Question } from '../types'
import {
  answersLooselyEqual,
  normalizeChoiceAnswer,
  normalizeJudgeAnswer,
  normalizeOrderAnswer,
} from './normalize'

export type GradeResult = {
  correct: boolean
  detail?: string
}

export function gradeQuestion(question: Question, given: string): GradeResult {
  const expected = question.answer ?? ''
  if (!expected) {
    return { correct: false, detail: '本题暂无标准答案，请对照解析后自行判断。' }
  }

  if (question.type === 'single' || (question.type === 'practical' && question.practicalMode === 'choice')) {
    const ok = normalizeChoiceAnswer(given) === normalizeChoiceAnswer(expected)
    return { correct: ok }
  }

  if (question.type === 'multiple') {
    const got = normalizeChoiceAnswer(given)
    const want = normalizeChoiceAnswer(expected)
    if (got === want) return { correct: true }
    const missed = [...want].filter((ch) => !got.includes(ch))
    const extra = [...got].filter((ch) => !want.includes(ch))
    const parts = []
    if (missed.length) parts.push(`漏选 ${missed.join('、')}`)
    if (extra.length) parts.push(`多选 ${extra.join('、')}`)
    return { correct: false, detail: parts.join('；') || '选项不完全一致' }
  }

  if (question.type === 'judge') {
    return { correct: normalizeJudgeAnswer(given) === normalizeJudgeAnswer(expected) }
  }

  if (question.type === 'practical' && question.practicalMode === 'order') {
    return { correct: normalizeOrderAnswer(given) === normalizeOrderAnswer(expected) }
  }

  return { correct: answersLooselyEqual(expected, given) }
}
