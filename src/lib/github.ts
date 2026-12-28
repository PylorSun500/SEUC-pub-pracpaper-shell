import { filterMarkdownPaths, toRepoPath } from './paths'
import type { RepoSettings } from '../types'

const API = 'https://api.github.com'

export type GitTreeBlob = {
  path: string
  sha: string
  type: string
}

type TreeResponse = {
  sha: string
  truncated: boolean
  tree: GitTreeBlob[]
}

type BlobResponse = {
  content: string
  encoding: string
}

export class GitHubError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

function headers(token: string): HeadersInit {
  const result: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  if (token.trim()) result.Authorization = `Bearer ${token.trim()}`
  return result
}

async function githubFetch<T>(url: string, token: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, { headers: headers(token) })
  } catch {
    throw new GitHubError('无法连接 GitHub，请检查网络后重试。', 0)
  }

  if (response.status === 401) {
    throw new GitHubError('Token 无效或已过期，请在设置中重新填写。', 401)
  }
  if (response.status === 403) {
    throw new GitHubError('GitHub 拒绝访问。请确认 Token 具有该仓库 Contents 只读权限，或稍后再试。', 403)
  }
  if (response.status === 404) {
    throw new GitHubError('找不到仓库、分支或文件。请检查 Owner / Repo / Branch / 路径。', 404)
  }
  if (!response.ok) {
    throw new GitHubError(`GitHub 请求失败（${response.status}）。`, response.status)
  }
  return (await response.json()) as T
}

export function decodeGithubBase64(content: string): string {
  const binary = atob(content.replace(/\s/g, ''))
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
  return new TextDecoder('utf-8').decode(bytes)
}

export async function listMarkdownFiles(settings: RepoSettings): Promise<{
  files: { relativePath: string; repoPath: string; sha: string }[]
  truncated: boolean
}> {
  const owner = encodeURIComponent(settings.owner.trim())
  const repo = encodeURIComponent(settings.repo.trim())
  const branch = encodeURIComponent(settings.branch.trim() || 'main')
  const tree = await githubFetch<TreeResponse>(
    `${API}/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
    settings.token,
  )

  const blobs = tree.tree.filter((item) => item.type === 'blob')
  const relative = filterMarkdownPaths(
    blobs.map((item) => item.path),
    settings.basePath,
  )
  const shaByRepoPath = new Map(blobs.map((item) => [item.path, item.sha]))

  return {
    truncated: tree.truncated,
    files: relative.map((relativePath) => {
      const repoPath = toRepoPath(settings.basePath, relativePath)
      return {
        relativePath,
        repoPath,
        sha: shaByRepoPath.get(repoPath) ?? '',
      }
    }),
  }
}

export async function fetchBlobText(settings: RepoSettings, sha: string): Promise<string> {
  const owner = encodeURIComponent(settings.owner.trim())
  const repo = encodeURIComponent(settings.repo.trim())
  const blob = await githubFetch<BlobResponse>(
    `${API}/repos/${owner}/${repo}/git/blobs/${sha}`,
    settings.token,
  )
  if (blob.encoding !== 'base64') {
    throw new GitHubError('GitHub 返回了无法识别的文件编码。', 500)
  }
  return decodeGithubBase64(blob.content)
}
