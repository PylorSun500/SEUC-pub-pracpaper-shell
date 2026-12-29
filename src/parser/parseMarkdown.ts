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
const RECORD_HEAD = /^(\d{8}[A-Z]?-\d+)[\s\u3000]+(.*)$/
const GROUP_HEAD = /^[（(]\s*([^）)]+)\s*[）)]\s*$/
const BLANK_MARK = /_{2,}|＿{2,}|□{2,}/g
const TAG_PREFIX = /^(\d+(?:\.\d+)+)(?:\s+([^。]*))?/
const HORIZONTAL_RULE = /^(?:---+|\*\*\*+|___+)$/

type SectionKind = QuestionType | 'answers' | 'skip' | 'other'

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
  if (text.includes('主观题')) return 'skip'
  if (text.includes('多项选择') || text.includes('多选题')) return 'multiple'
  if (text.includes('单项选择') || text.includes('单选题')) return 'single'
  if (text.includes('判断题')) return 'judge'
  if (text.includes('填空题')) return 'fill'
  if (text.includes('操作题') || text.includes('综合应用')) return 'practical'
  if (text.includes('选词填空') || text.includes('阅读理解') || text.includes('写作')) return 'practical'
  return 'other'
}

export function extractExplanationTag(explanation?: string): string | undefined {
  const text = explanation?.trim()
  if (!text) return undefined
  const match = text.match(TAG_PREFIX)
  if (!match?.[1]) return undefined
  const name = match[2]?.trim()
  return name ? `${match[1]} ${name}` : match[1]
}

function parseQuestionHead(text: string): { number: number; answerKey?: string; stem: string } | null {
  const record = text.match(RECORD_HEAD)
  if (record) {
    return { number: 0, answerKey: record[1], stem: record[2] ?? '' }
  }
  const numbered = text.match(QUESTION_HEAD)
  if (numbered) {
    return { number: Number(numbered[1]), stem: numbered[2] ?? '' }
  }
  return null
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
  let skipSubjectiveAnswers = false
  let collectingCase = false

  const flush = () => {
    if (!current) return
    questions.push(finalizeQuestion(filePath, chapter, section, title, current))
    current = null
  }

  for (const rawLine of lines) {
    const line = rawLine.replace(/\t/g, '  ')
    const trimmed = line.trim()
    if (HORIZONTAL_RULE.test(trimmed)) continue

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
      skipSubjectiveAnswers = false
      caseGroup = undefined
      caseContextLines = []
      collectingCase = false
      continue
    }

    if (inAnswers) {
      const answerHead = trimmed.match(H3)
      if (answerHead && !trimmed.startsWith('####')) {
        skipSubjectiveAnswers = (answerHead[1] ?? '').includes('主观题')
        continue
      }
      if (skipSubjectiveAnswers) continue
      const row = parseAnswerRow(trimmed)
      if (row) answers.set(normalizeAnswerKey(row.key), row)
      continue
    }

    if (kind === 'skip') continue

    if (kind === 'other') {
      const maybeGroup = trimmed.match(H3)
      if (maybeGroup && GROUP_HEAD.test((maybeGroup[1] ?? '').trim())) {
        kind = 'practical'
      } else {
        if (trimmed.startsWith('### ')) {
          warnings.push({
            filePath,
            message: `无法识别题目 ${trimmed}`,
          })
        }
        continue
      }
    }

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
        const parsed = parseQuestionHead((h4[1] ?? '').trim())
        if (!parsed || !caseGroup) {
          warnings.push({
            filePath,
            message: `无法识别小题 ${trimmed}`,
          })
          continue
        }
        const number = parsed.number
        current = {
          type: 'practical',
          number,
          answerKey: parsed.answerKey ?? practicalAnswerKey(caseGroup, number),
          stemLines: parsed.stem ? [parsed.stem] : [],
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
        const parsed = parseQuestionHead((h3[1] ?? '').trim())
        if (!parsed) {
          warnings.push({
            filePath,
            message: `无法识别题目 ${trimmed}`,
          })
          continue
        }
        const number = parsed.number
        current = {
          type: kind,
          number,
          answerKey: parsed.answerKey ?? `${TYPE_PREFIX[kind]}${number}`,
          stemLines: parsed.stem ? [parsed.stem] : [],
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
    let found = answers.get(key)
    if (!found && question.number > 0) {
      const plain = String(question.number)
      const sameNumber = questions.filter((item) => item.number === question.number)
      if (sameNumber.length === 1) {
        found = answers.get(plain)
        if (found) usedKeys.add(plain)
      }
    }
    if (!found) {
      warnings.push({
        filePath,
        message: `缺少答案 ${question.answerKey}`,
      })
      continue
    }
    question.answer = found.answer
    question.explanation = found.explanation
    question.tag = extractExplanationTag(found.explanation)
    if (question.type === 'fill') {
      const fromAnswer = found.answer.split(/[；;]/).filter((part) => part.trim()).length
      question.blanks = Math.max(question.blanks, fromAnswer, 1)
    }
  }

  for (const key of answers.keys()) {
    if (!usedKeys.has(key)) {
      warnings.push({
        filePath,
        message: `多余答案 ${key}`,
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
