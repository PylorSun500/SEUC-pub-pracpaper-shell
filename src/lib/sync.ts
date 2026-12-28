import { parseMarkdownFile } from '../parser/parseMarkdown'
import type { CachedFile, ParsedFile, RepoSettings, SyncMeta } from '../types'
import { clearFileCache, deleteCachedFile, readAllCachedFiles, readCachedFile, writeCachedFile } from './cache'
import { fetchBlobText, listMarkdownFiles } from './github'

export type SyncResult = {
  files: ParsedFile[]
  meta: SyncMeta
}

export async function loadCachedBank(): Promise<ParsedFile[]> {
  const cached = await readAllCachedFiles()
  return cached
    .map((item) => item.parsed)
    .sort((a, b) => a.path.localeCompare(b.path, 'zh-CN'))
}

export async function syncQuestionBank(
  settings: RepoSettings,
  options: { force?: boolean; onProgress?: (message: string) => void } = {},
): Promise<SyncResult> {
  if (!settings.token.trim()) {
    throw new Error('请先在设置中填写 GitHub Personal Access Token。')
  }

  options.onProgress?.('正在读取仓库目录…')
  const listing = await listMarkdownFiles(settings)
  const keep = new Set(listing.files.map((file) => file.relativePath))
  const existing = await readAllCachedFiles()

  for (const item of existing) {
    if (!keep.has(item.path)) await deleteCachedFile(item.path)
  }

  const parsedFiles: ParsedFile[] = []
  let fetched = 0

  for (const [index, file] of listing.files.entries()) {
    options.onProgress?.(`正在同步 ${index + 1} / ${listing.files.length}：${file.relativePath}`)
    const cached = options.force ? undefined : await readCachedFile(file.relativePath)
    if (cached && cached.sha === file.sha) {
      parsedFiles.push(cached.parsed)
      continue
    }

    const markdown = await fetchBlobText(settings, file.sha)
    const parsed = parseMarkdownFile(file.relativePath, markdown, file.sha)
    const record: CachedFile = {
      path: file.relativePath,
      sha: file.sha,
      parsed,
      fetchedAt: Date.now(),
    }
    await writeCachedFile(record)
    parsedFiles.push(parsed)
    fetched += 1
  }

  parsedFiles.sort((a, b) => a.path.localeCompare(b.path, 'zh-CN'))
  const questionCount = parsedFiles.reduce((sum, file) => sum + file.questions.length, 0)
  const truncatedNote = listing.truncated ? ' 目录结果被 GitHub 截断，部分文件可能未列出。' : ''

  return {
    files: parsedFiles,
    meta: {
      lastSyncedAt: Date.now(),
      fileCount: parsedFiles.length,
      questionCount,
      status: 'idle',
      message: `已同步 ${parsedFiles.length} 个文件、${questionCount} 道题，本次新拉取 ${fetched} 个文件。${truncatedNote}`,
    },
  }
}

export async function resetQuestionCache(): Promise<void> {
  await clearFileCache()
}
