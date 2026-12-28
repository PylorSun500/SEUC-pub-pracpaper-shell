import { chapterAndSection } from '../lib/paths'
import type {
  ParseWarning,
  ParsedFile,
  PracticalMode,
  Question,
  QuestionOption,
  QuestionType,
} from '../types'
import { TYPE_PREFIX } from '../types'
import { normalizeAnswerKey, practicalAnswerKey } from './answerKey'

const H1 = /^#\s+(.+)$/
const H2 = /^##\s+(.+)$/
const H3 = /^###\s+(.+)$/
const H4 = /^####\s+(.+)$/
const OPTION_LINE = /^\s*(?:[-*]\s*)?([A-Da-d])[\.、．:：]\s*(.*)$/
const STEP_LINE = /^\s*([①②③④⑤⑥⑦⑧⑨⑩])\s*(.*)$/
const QUESTION_HEAD = /^(\d+)\s*[\.、．:：]\s*(.*)$/
const GROUP_HEAD = /^[（(]\s*([^）)]+)\s*[）)]\s*$/
const BLANK_MARK = /_{2,}|＿{2,}|□{2,}/g

type SectionKind = QuestionType | 'answers' | 'other'

type DraftQuestion = {
  type: QuestionType
  number: number
  answerKey: string
  stemLines: string[]
  options: QuestionOption[]
  steps: string[]
  caseGroup?: string
  caseContext?: string
}

export function classifySection(heading: string): SectionKind {
  const text = heading.replace(/\s+/g, '')
  if (text.includes('参考答案')) return 'answers'
  if (text.includes('多项选择') || text.includes('多选题')) return 'multiple'
  if (text.includes('单项选择') || text.includes('单选题')) return 'single'
  if (text.includes('判断题')) return 'judge'
  if (text.includes('填空题')) return 'fill'
  if (text.includes('操作题') || text.includes('综合应用')) return 'practical'
  return 'other'
}

export function parseMarkdownFile(filePath: string, content: string, sha?: string): ParsedFile {
  const { chapter, section } = chapterAndSection(filePath)
  const lines = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n')
  const warnings: ParseWarning[] = []
  const questions: Question[] = []
  const answers = new Map<string, { answer: string; explanation?: string }>()

  let title = section
  let kind: SectionKind = 'other'
  let current: DraftQuestion | null = null
  let caseGroup: string | undefined
  let caseContextLines: string[] = []
  let inAnswers = false
  let collectingCase = false

  const flush = () => {
    if (!current) return
    questions.push(finalizeQuestion(filePath, chapter, section, title, current))
    current = null
  }

  for (const rawLine of lines) {
    const line = rawLine.replace(/\t/g, '  ')
    const trimmed = line.trim()

    const h1 = trimmed.match(H1)
    if (h1 && !trimmed.startsWith('##')) {
      title = (h1[1] ?? title).trim()
      continue
    }

    const h2 = trimmed.match(H2)
    if (h2 && !trimmed.startsWith('###')) {
      flush()
      kind = classifySection(h2[1] ?? '')
      inAnswers = kind === 'answers'
      caseGroup = undefined
      caseContextLines = []
      collectingCase = false
      continue
    }

    if (inAnswers) {
      const row = parseAnswerRow(trimmed)
      if (row) answers.set(normalizeAnswerKey(row.key), row)
      continue
    }

    if (kind === 'other') continue

    if (kind === 'practical') {
      const h3 = trimmed.match(H3)
      if (h3 && !trimmed.startsWith('####')) {
        flush()
        const groupMatch = (h3[1] ?? '').trim().match(GROUP_HEAD)
        if (groupMatch) {
          caseGroup = groupMatch[1]
          caseContextLines = []
          collectingCase = true
          continue
        }
      }

      const h4 = trimmed.match(H4)
      if (h4) {
        flush()
        collectingCase = false
        const parsed = (h4[1] ?? '').trim().match(QUESTION_HEAD)
        if (!parsed || !caseGroup) {
          warnings.push({
            filePath,
            message: `无法识别操作题小题标题：${trimmed}`,
          })
          continue
        }
        const number = Number(parsed[1])
        current = {
          type: 'practical',
          number,
          answerKey: practicalAnswerKey(caseGroup, number),
          stemLines: parsed[2] ? [parsed[2]] : [],
          options: [],
          steps: [],
          caseGroup,
          caseContext: caseContextLines.join('\n').trim(),
        }
        continue
      }

      if (collectingCase) {
        if (trimmed.startsWith('>')) {
          caseContextLines.push(trimmed.replace(/^>\s?/, ''))
        } else if (trimmed) {
          caseContextLines.push(trimmed)
        }
        continue
      }
    } else if (kind === 'single' || kind === 'multiple' || kind === 'judge' || kind === 'fill') {
      const h3 = trimmed.match(H3)
      if (h3 && !trimmed.startsWith('####')) {
        flush()
        const parsed = (h3[1] ?? '').trim().match(QUESTION_HEAD)
        if (!parsed) {
          warnings.push({
            filePath,
            message: `无法识别题目标题：${trimmed}`,
          })
          continue
        }
        const number = Number(parsed[1])
        current = {
          type: kind,
          number,
          answerKey: `${TYPE_PREFIX[kind]}${number}`,
          stemLines: parsed[2] ? [parsed[2]] : [],
          options: [],
          steps: [],
        }
        continue
      }
    }

    if (!current) continue
    if (!trimmed) {
      if (current.stemLines.length > 0 && current.options.length === 0 && current.steps.length === 0) {
        current.stemLines.push('')
      }
      continue
    }

    const option = trimmed.match(OPTION_LINE)
    if (option) {
      current.options.push({
        key: (option[1] ?? '').toUpperCase(),
        text: (option[2] ?? '').trim(),
      })
      continue
    }

    const step = trimmed.match(STEP_LINE)
    if (step) {
      current.steps.push(`${step[1]}${step[2] ? ` ${step[2].trim()}` : ''}`)
      continue
    }

    if (current.options.length > 0) {
      const last = current.options[current.options.length - 1]
      if (last) last.text = `${last.text} ${trimmed}`.trim()
      continue
    }

    if (current.steps.length > 0) {
      current.steps[current.steps.length - 1] = `${current.steps[current.steps.length - 1]} ${trimmed}`.trim()
      continue
    }

    if (/^答[:：]/.test(trimmed)) continue
    current.stemLines.push(trimmed)
  }

  flush()

  const usedKeys = new Set<string>()
  for (const question of questions) {
    const key = normalizeAnswerKey(question.answerKey)
    usedKeys.add(key)
    const found = answers.get(key)
    if (!found) {
      warnings.push({
        filePath,
        message: `题目 ${question.answerKey} 在参考答案表中缺失`,
      })
      continue
    }
    question.answer = found.answer
    question.explanation = found.explanation
    if (question.type === 'fill') {
      const fromAnswer = found.answer.split(/[；;]/).filter((part) => part.trim()).length
      question.blanks = Math.max(question.blanks, fromAnswer, 1)
    }
  }

  for (const key of answers.keys()) {
    if (!usedKeys.has(key)) {
      warnings.push({
        filePath,
        message: `参考答案 ${key} 找不到对应题目`,
      })
    }
  }

  return {
    path: filePath,
    sha,
    chapter,
    section,
    title,
    questions,
    warnings,
  }
}

function finalizeQuestion(
  filePath: string,
  chapter: string,
  section: string,
  sectionTitle: string,
  draft: DraftQuestion,
): Question {
  const stem = draft.stemLines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  const blanks = Math.max(stem.match(BLANK_MARK)?.length ?? 0, draft.type === 'fill' ? 1 : 0)
  let practicalMode: PracticalMode | undefined
  if (draft.type === 'practical') {
    if (draft.options.length > 0) practicalMode = 'choice'
    else if (draft.steps.length > 0) practicalMode = 'order'
    else practicalMode = 'open'
  }

  return {
    id: `${filePath}::${normalizeAnswerKey(draft.answerKey)}`,
    filePath,
    chapter,
    section,
    sectionTitle,
    type: draft.type,
    number: draft.number,
    answerKey: normalizeAnswerKey(draft.answerKey),
    stem,
    options: draft.options,
    blanks,
    caseGroup: draft.caseGroup,
    caseContext: draft.caseContext,
    steps: draft.steps,
    practicalMode,
  }
}

function parseAnswerRow(line: string): { key: string; answer: string; explanation?: string } | null {
  if (!line.startsWith('|')) return null
  const cells = line
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim())
  if (cells.length < 2) return null
  const key = cells[0] ?? ''
  const answer = cells[1] ?? ''
  if (!key || key === '题号' || /^:?-{3,}:?$/.test(key) || /^:?-{3,}:?$/.test(answer)) return null
  const explanationRaw = cells[2] ?? ''
  const explanation = !explanationRaw || explanationRaw === '—' || explanationRaw === '-' ? undefined : explanationRaw
  return { key, answer, explanation }
}

export function collectBankWarnings(files: ParsedFile[]): ParseWarning[] {
  return files.flatMap((file) => file.warnings)
}
