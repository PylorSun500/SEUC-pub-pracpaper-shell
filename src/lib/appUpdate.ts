export const RELEASE_API = 'https://api.github.com/repos/PylorSun500/SEUC-pub-pracpaper-shell/releases/latest'

export type ReleaseAsset = {
  name: string
  browser_download_url: string
}

export type LatestRelease = {
  tag_name: string
  assets: ReleaseAsset[]
}

export function parseVersion(value: string): number[] {
  const cleaned = value.trim().replace(/^v/i, '')
  const parts = cleaned.split('.').map((part) => Number.parseInt(part, 10))
  if (parts.length === 0 || parts.some((part) => Number.isNaN(part))) return []
  return parts
}

export function compareVersions(left: string, right: string): number {
  const a = parseVersion(left)
  const b = parseVersion(right)
  const length = Math.max(a.length, b.length)
  for (let index = 0; index < length; index += 1) {
    const delta = (a[index] ?? 0) - (b[index] ?? 0)
    if (delta !== 0) return delta
  }
  return 0
}

export function apkAsset(release: LatestRelease): ReleaseAsset | undefined {
  return release.assets.find((asset) => asset.name.toLowerCase().endsWith('.apk'))
}

export async function fetchLatestRelease(): Promise<LatestRelease | null> {
  try {
    const response = await fetch(RELEASE_API, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    })
    if (!response.ok) return null
    return (await response.json()) as LatestRelease
  } catch {
    return null
  }
}
