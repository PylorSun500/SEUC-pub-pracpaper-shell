const MARKDOWN_EXT = /\.md$/i

export function normalizeBasePath(basePath: string): string {
  return basePath.replace(/^\/+|\/+$/g, '').replace(/\\/g, '/')
}

export function isExcludedMarkdownPath(relativePath: string): boolean {
  const parts = relativePath.split('/').filter(Boolean)
  if (parts.length === 0) return true
  const fileName = parts[parts.length - 1] ?? ''
  if (fileName.toLowerCase() === 'claude.md') return true
  return parts.some((part) => part.startsWith('_') || part.startsWith('.'))
}

export function filterMarkdownPaths(paths: string[], basePath: string): string[] {
  return filterSubjectPaths(paths, [basePath], []).map((path) => {
    const prefix = normalizeBasePath(basePath)
    const root = prefix ? `${prefix}/` : ''
    return root && path.startsWith(root) ? path.slice(root.length) : path
  })
}

function matchesPrefix(path: string, prefix: string): boolean {
  const clean = normalizeBasePath(prefix)
  if (!clean) return true
  return path === clean || path.startsWith(`${clean}/`)
}

function isExcludedByList(path: string, excludes: string[]): boolean {
  const fileName = path.split('/').filter(Boolean).pop() ?? path
  return excludes.some((rule) => {
    const clean = normalizeBasePath(rule)
    if (!clean) return false
    if (clean.includes('/')) return matchesPrefix(path, clean)
    return fileName === clean || path.split('/').includes(clean)
  })
}

export function filterSubjectPaths(paths: string[], includes: string[], excludes: string[]): string[] {
  const includeList = includes.map(normalizeBasePath).filter(Boolean)
  return paths
    .filter((path) => MARKDOWN_EXT.test(path))
    .filter((path) => (includeList.length ? includeList.some((prefix) => matchesPrefix(path, prefix)) : true))
    .filter((path) => !isExcludedByList(path, excludes))
    .filter((path) => !isExcludedMarkdownPath(path))
    .sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

export function toTreePath(treeRoot: string, repoPath: string): string {
  const prefix = normalizeBasePath(treeRoot)
  const root = prefix ? `${prefix}/` : ''
  return root && repoPath.startsWith(root) ? repoPath.slice(root.length) : repoPath
}

export function chapterAndSection(relativePath: string): { chapter: string; section: string } {
  const parts = relativePath.split('/').filter(Boolean)
  const fileName = parts[parts.length - 1] ?? relativePath
  const section = fileName.replace(/\.md$/i, '')
  const chapter = parts.length > 1 ? (parts[parts.length - 2] ?? '未分类') : '未分类'
  return { chapter, section }
}

export function toRepoPath(basePath: string, relativePath: string): string {
  const prefix = normalizeBasePath(basePath)
  return prefix ? `${prefix}/${relativePath}` : relativePath
}
