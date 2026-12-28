import { parseMarkdownFile } from '../parser/parseMarkdown'
import { DEMO_FILES } from '../data/demoMarkdown'
import type { ParsedFile, Question } from '../types'

export function loadDemoBank(): ParsedFile[] {
  return DEMO_FILES.map((file) => parseMarkdownFile(file.path, file.content, 'demo'))
}

export function flattenQuestions(files: ParsedFile[]): Question[] {
  return files.flatMap((file) => file.questions)
}

export function groupByChapter(files: ParsedFile[]): {
  chapter: string
  sections: ParsedFile[]
}[] {
  const map = new Map<string, ParsedFile[]>()
  for (const file of files) {
    const list = map.get(file.chapter) ?? []
    list.push(file)
    map.set(file.chapter, list)
  }
  return [...map.entries()].map(([chapter, sections]) => ({
    chapter,
    sections: sections.sort((a, b) => a.section.localeCompare(b.section, 'zh-CN')),
  }))
}

export function shuffle<T>(items: T[]): T[] {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const current = next[i]!
    next[i] = next[j]!
    next[j] = current
  }
  return next
}
