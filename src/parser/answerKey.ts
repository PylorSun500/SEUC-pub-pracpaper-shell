const CN_NUM: Record<string, string> = {
  '1': '一',
  '2': '二',
  '3': '三',
  '4': '四',
  '5': '五',
  '6': '六',
  '7': '七',
  '8': '八',
  '9': '九',
  '10': '十',
}

export function normalizeGroupLabel(raw: string): string {
  const trimmed = raw.trim().replace(/[()（）\s]/g, '')
  return CN_NUM[trimmed] ?? trimmed
}

export function normalizeAnswerKey(raw: string): string {
  const text = raw
    .trim()
    .replace(/\u3000/g, ' ')
    .replace(/[()]/g, (ch) => (ch === '(' ? '（' : '）'))
    .replace(/\s+/g, '')

  const practical = text.match(/^操（([^）]+)）(\d+)$/)
  if (practical) {
    return `操（${normalizeGroupLabel(practical[1] ?? '')}）${practical[2]}`
  }

  const simple = text.match(/^([选多判填操])(\d+)$/)
  if (simple) return `${simple[1]}${simple[2]}`

  return text
}

export function practicalAnswerKey(group: string, number: number): string {
  return `操（${normalizeGroupLabel(group)}）${number}`
}
