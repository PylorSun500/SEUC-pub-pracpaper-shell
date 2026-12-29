import type { ParsedFile, ProgressState, Question } from '../types'

export type ChapterTreeNode = {
  id: string
  name: string
  kind: 'folder' | 'file'
  path?: string
  children: ChapterTreeNode[]
  filePaths: string[]
  questions: Question[]
}

export type NodeSelection = 'none' | 'some' | 'all'

function baseName(id: string): string {
  const parts = id.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? id
}

export function leadingNumber(name: string): number | null {
  const match = name.match(/^(\d+)/)
  return match ? Number(match[1]) : null
}

export function compareNaturalName(a: string, b: string): number {
  const numA = leadingNumber(a)
  const numB = leadingNumber(b)
  if (numA !== null && numB !== null && numA !== numB) return numA - numB
  if (numA !== null && numB === null) return -1
  if (numA === null && numB !== null) return 1
  return a.localeCompare(b, 'zh-CN')
}

function sortNodes(nodes: ChapterTreeNode[]): ChapterTreeNode[] {
  return [...nodes]
    .map((node) => ({ ...node, children: sortNodes(node.children) }))
    .sort(
      (a, b) =>
        compareNaturalName(baseName(a.id), baseName(b.id)) || a.id.localeCompare(b.id, 'zh-CN'),
    )
}

function collect(node: ChapterTreeNode): void {
  if (node.kind === 'file') {
    node.filePaths = node.path ? [node.path] : []
    return
  }
  for (const child of node.children) collect(child)
  node.filePaths = node.children.flatMap((child) => child.filePaths)
  node.questions = node.children.flatMap((child) => child.questions)
}

function fileStem(node: ChapterTreeNode): string {
  const raw = node.path ?? node.name
  const base = raw.split('/').filter(Boolean).pop() ?? raw
  return base.replace(/\.md$/i, '')
}

function collapseSameNameFile(node: ChapterTreeNode): ChapterTreeNode {
  const children = node.children.map(collapseSameNameFile)
  if (node.kind === 'folder' && children.length === 1) {
    const only = children[0]!
    if (only.kind === 'file' && fileStem(only) === node.name) {
      return { ...only, children: [] }
    }
  }
  return { ...node, children }
}

function hoistMarkdownFolder(nodes: ChapterTreeNode[]): ChapterTreeNode[] {
  return nodes.flatMap((node) => (node.name === 'markdown' && node.kind === 'folder' ? node.children : [node]))
}

export function buildChapterTree(files: ParsedFile[]): ChapterTreeNode[] {
  const root: ChapterTreeNode = {
    id: '',
    name: '',
    kind: 'folder',
    children: [],
    filePaths: [],
    questions: [],
  }

  for (const file of files) {
    const parts = file.path.split('/').filter(Boolean)
    if (parts.length === 0) continue
    let current = root
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index]!
      const isLeaf = index === parts.length - 1
      const id = parts.slice(0, index + 1).join('/')
      let child = current.children.find((item) => item.id === id)
      if (!child) {
        child = {
          id,
          name: isLeaf ? file.title || file.section || part.replace(/\.md$/i, '') : part,
          kind: isLeaf ? 'file' : 'folder',
          path: isLeaf ? file.path : undefined,
          children: [],
          filePaths: [],
          questions: isLeaf ? file.questions : [],
        }
        current.children.push(child)
      } else if (isLeaf) {
        child.kind = 'file'
        child.path = file.path
        child.name = file.title || file.section || child.name
        child.questions = file.questions
      }
      current = child
    }
  }

  const sorted = hoistMarkdownFolder(sortNodes(root.children)).map(collapseSameNameFile)
  const resorted = sortNodes(sorted)
  for (const child of resorted) collect(child)
  return resorted
}

export function folderIds(nodes: ChapterTreeNode[]): string[] {
  const ids: string[] = []
  const walk = (list: ChapterTreeNode[]) => {
    for (const node of list) {
      if (node.children.length > 0) {
        ids.push(node.id)
        walk(node.children)
      }
    }
  }
  walk(nodes)
  return ids
}

export function topLevelFolderIds(nodes: ChapterTreeNode[]): string[] {
  return nodes.filter((node) => node.children.length > 0).map((node) => node.id)
}

export function allFilePaths(nodes: ChapterTreeNode[]): string[] {
  return nodes.flatMap((node) => node.filePaths)
}

export function nodeSelection(selected: string[], filePaths: string[]): NodeSelection {
  if (filePaths.length === 0) return 'none'
  const chosen = filePaths.filter((path) => selected.includes(path)).length
  if (chosen === 0) return 'none'
  if (chosen === filePaths.length) return 'all'
  return 'some'
}

export function toggleNodeSelection(selected: string[], filePaths: string[]): string[] {
  if (filePaths.length === 0) return selected
  const state = nodeSelection(selected, filePaths)
  if (state === 'all') return selected.filter((path) => !filePaths.includes(path))
  return [...new Set([...selected, ...filePaths])]
}

export function pruneTreePrefs(
  selected: string[],
  expanded: string[] | null,
  nodes: ChapterTreeNode[],
): { selected: string[]; expanded: string[] } {
  const paths = new Set(allFilePaths(nodes))
  const folders = new Set(folderIds(nodes))
  return {
    selected: selected.filter((path) => paths.has(path)),
    expanded: (expanded ?? topLevelFolderIds(nodes)).filter((id) => folders.has(id)),
  }
}

export function statsForQuestions(questions: Question[], progress: ProgressState) {
  const practiced = questions.filter((item) => progress.records[item.id]).length
  const correct = questions.filter((item) => progress.records[item.id]?.correct).length
  return {
    total: questions.length,
    practiced,
    accuracy: practiced ? Math.round((correct / practiced) * 100) : 0,
  }
}

export type VisibleTreeItem = {
  node: ChapterTreeNode
  level: number
  parentId: string | null
}

export function countTreeNodes(nodes: ChapterTreeNode[]): number {
  return nodes.reduce((sum, node) => sum + 1 + countTreeNodes(node.children), 0)
}

export function tagKey(tag: string): string {
  return tag.match(/^(\d+(?:\.\d+)*)/)?.[1] ?? tag
}

function compareTag(a: string, b: string): number {
  const partsA = tagKey(a).split('.').map(Number)
  const partsB = tagKey(b).split('.').map(Number)
  const length = Math.max(partsA.length, partsB.length)
  for (let index = 0; index < length; index += 1) {
    const delta = (partsA[index] ?? -1) - (partsB[index] ?? -1)
    if (delta !== 0) return delta
  }
  return a.localeCompare(b, 'zh-CN')
}

export function collectQuestionTags(questions: Question[]): string[] {
  const byKey = new Map<string, string>()
  for (const question of questions) {
    if (!question.tag) continue
    const key = tagKey(question.tag)
    const current = byKey.get(key)
    if (!current || question.tag.length > current.length) byKey.set(key, question.tag)
  }
  return [...byKey.values()].sort(compareTag)
}

export function questionMatchesTags(question: Question, selectedTags: string[]): boolean {
  if (selectedTags.length === 0) return true
  if (!question.tag) return false
  const key = tagKey(question.tag)
  return selectedTags.some((tag) => tagKey(tag) === key)
}

export type TreeSearchResult = {
  nodes: ChapterTreeNode[]
  expanded: string[]
  matchIds: string[]
}

export function filterTreeForSearch(nodes: ChapterTreeNode[], query: string): TreeSearchResult {
  const needle = query.trim().toLowerCase()
  if (!needle) return { nodes, expanded: [], matchIds: [] }
  const matchIds: string[] = []
  const expanded: string[] = []

  const walk = (list: ChapterTreeNode[]): ChapterTreeNode[] => {
    const next: ChapterTreeNode[] = []
    for (const node of list) {
      const children = walk(node.children)
      const selfMatch = node.name.toLowerCase().includes(needle)
      if (selfMatch) matchIds.push(node.id)
      if (selfMatch || children.length > 0) {
        if (children.length > 0) expanded.push(node.id)
        next.push({ ...node, children: selfMatch && children.length === 0 ? [] : children })
      }
    }
    return next
  }

  return { nodes: walk(nodes), expanded, matchIds }
}

export function highlightMatch(name: string, query: string): { text: string; match: boolean }[] {
  const needle = query.trim()
  if (!needle) return [{ text: name, match: false }]
  const lower = name.toLowerCase()
  const target = needle.toLowerCase()
  const parts: { text: string; match: boolean }[] = []
  let cursor = 0
  while (cursor < name.length) {
    const index = lower.indexOf(target, cursor)
    if (index < 0) {
      parts.push({ text: name.slice(cursor), match: false })
      break
    }
    if (index > cursor) parts.push({ text: name.slice(cursor, index), match: false })
    parts.push({ text: name.slice(index, index + needle.length), match: true })
    cursor = index + needle.length
  }
  return parts
}

export function visibleTreeItems(
  nodes: ChapterTreeNode[],
  expanded: string[],
  level = 1,
  parentId: string | null = null,
): VisibleTreeItem[] {
  const items: VisibleTreeItem[] = []
  for (const node of nodes) {
    items.push({ node, level, parentId })
    if (node.children.length > 0 && expanded.includes(node.id)) {
      items.push(...visibleTreeItems(node.children, expanded, level + 1, node.id))
    }
  }
  return items
}
