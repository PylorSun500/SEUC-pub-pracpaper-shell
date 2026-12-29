import { describe, expect, it } from 'vitest'
import { apkAsset, compareVersions, parseVersion } from './appUpdate'

describe('app update versions', () => {
  it('parses tags with or without a v prefix', () => {
    expect(parseVersion('v1.2.3')).toEqual([1, 2, 3])
    expect(parseVersion('1.0.0')).toEqual([1, 0, 0])
  })

  it('compares dotted versions', () => {
    expect(compareVersions('1.0.1', '1.0.0')).toBeGreaterThan(0)
    expect(compareVersions('v1.0.0', '1.0.0')).toBe(0)
    expect(compareVersions('1.0.0', '1.1.0')).toBeLessThan(0)
  })

  it('picks the apk asset', () => {
    expect(
      apkAsset({
        tag_name: 'v1.0.1',
        assets: [
          { name: 'notes.txt', browser_download_url: 'https://example.com/notes.txt' },
          { name: 'shuati.apk', browser_download_url: 'https://example.com/shuati.apk' },
        ],
      })?.name,
    ).toBe('shuati.apk')
  })
})
