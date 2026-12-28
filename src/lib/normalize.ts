const FULLWIDTH_OFFSET = 0xfee0

const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
}

const PUNCT_MAP: Record<string, string> = {
  '，': ',',
  '。': '.',
  '；': ';',
  '：': ':',
  '！': '!',
  '？': '?',
  '（': '(',
  '）': ')',
  '【': '[',
  '】': ']',
  '、': ',',
  '“': '"',
  '”': '"',
  '‘': "'",
  '’': "'",
  '－': '-',
  '—': '-',
  '～': '~',
}

export function toHalfWidth(input: string): string {
  return input.replace(/[\uFF01-\uFF5E]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - FULLWIDTH_OFFSET),
  )
}

export function normalizeText(input: string): string {
  let text = toHalfWidth(input).replace(/\u3000/g, ' ')
  text = text.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, (ch) => SUBSCRIPT_MAP[ch] ?? ch)
  text = text.replace(/[，。；：！？（）【】、“”‘’－—～、]/g, (ch) => PUNCT_MAP[ch] ?? ch)
  text = text.replace(/\s+/g, '')
  return text.toLowerCase()
}

export function splitBlanks(answer: string): string[] {
  return answer
    .split(/[；;]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
}

function extractNumericCore(original: string, normalized: string): string | null {
  const explicitBase =
    /[₀₁₂₃₄₅₆₇₈₉]/.test(original) ||
    /[()（）]/.test(original) ||
    /(?:[bdho]|进制)$/i.test(toHalfWidth(original).replace(/\s+/g, ''))
  const compact = normalized.replace(/[()]/g, '').toLowerCase()
  if (!/^[0-9a-f]+(?:2|8|10|16|[bdho])?$/.test(compact)) return null
  if (!explicitBase) return compact
  const stripped = compact.match(/^([0-9a-f]+)(?:10|16|2|8|[bdho])$/)
  return stripped?.[1] ?? compact
}

export function answersLooselyEqual(expected: string, given: string): boolean {
  const left = normalizeText(expected)
  const right = normalizeText(given)
  if (!left || !right) return left === right
  if (left === right) return true

  const leftParts = splitBlanks(expected).map(normalizeText)
  const rightParts = splitBlanks(given).map(normalizeText)
  if (leftParts.length > 1 && leftParts.length === rightParts.length) {
    return leftParts.every(
      (part, index) =>
        part === rightParts[index] ||
        baseTolerantEqual(expected, given, part, rightParts[index] ?? ''),
    )
  }

  return baseTolerantEqual(expected, given, left, right)
}

function baseTolerantEqual(expectedRaw: string, givenRaw: string, expected: string, given: string): boolean {
  if (expected === given) return true
  const a = extractNumericCore(expectedRaw, expected)
  const b = extractNumericCore(givenRaw, given)
  return Boolean(a && b && a === b)
}

export function normalizeChoiceAnswer(answer: string): string {
  return toHalfWidth(answer)
    .toUpperCase()
    .replace(/[^A-D]/g, '')
    .split('')
    .filter((ch, index, arr) => arr.indexOf(ch) === index)
    .sort()
    .join('')
}

export function normalizeJudgeAnswer(answer: string): 'T' | 'F' | '' {
  const text = normalizeText(answer)
  if (['t', 'true', '正确', '对', '是', '√', '✓'].includes(text)) return 'T'
  if (['f', 'false', '错误', '错', '否', '×', 'x', '✗'].includes(text)) return 'F'
  return ''
}

export function normalizeOrderAnswer(answer: string): string {
  return toHalfWidth(answer).replace(/[^\d①②③④⑤⑥⑦⑧⑨⑩]/g, '')
}
