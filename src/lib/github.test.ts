import { afterEach, describe, expect, it, vi } from 'vitest'
import { GitHubError, listMarkdownFiles } from './github'
import type { RepoSettings } from '../types'

const settings: RepoSettings = {
  owner: 'PylorSun500',
  repo: 'SEUC-Computer-Science',
  branch: 'main',
  includes: ['markdown'],
  excludes: [],
  treeRoot: 'markdown',
  token: 'secret-token',
}

describe('GitHub rate limits', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('treats 403 with no remaining quota as a rate limit', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ message: 'API rate limit exceeded for xxx' }), {
          status: 403,
          headers: { 'x-ratelimit-remaining': '0' },
        }),
      ),
    )
    await expect(listMarkdownFiles(settings)).rejects.toMatchObject({
      message: 'GitHub 请求过于频繁，请稍后再试',
      status: 403,
    } satisfies Partial<GitHubError>)
  })

  it('treats 429 as a rate limit', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 429 })),
    )
    await expect(listMarkdownFiles(settings)).rejects.toMatchObject({
      message: 'GitHub 请求过于频繁，请稍后再试',
      status: 429,
    })
  })

  it('keeps a normal 403 as a permission error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ message: 'Resource not accessible by personal access token' }), {
          status: 403,
          headers: { 'x-ratelimit-remaining': '12' },
        }),
      ),
    )
    await expect(listMarkdownFiles(settings)).rejects.toMatchObject({
      message: '需要仓库只读权限',
      status: 403,
    })
  })
})
