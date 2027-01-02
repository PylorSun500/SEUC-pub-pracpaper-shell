import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from './storage'
import { settingsDraftDirty, shouldConfirmSettingsClose, subjectDraftDirty } from './settingsDraft'

describe('settings dirty state', () => {
  it('is clean when the draft matches the opened settings', () => {
    expect(settingsDraftDirty(DEFAULT_SETTINGS, DEFAULT_SETTINGS)).toBe(false)
  })

  it('detects source, token, preference, and subject edits', () => {
    expect(settingsDraftDirty(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, source: 'github' })).toBe(true)
    expect(settingsDraftDirty(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, token: 'abc' })).toBe(true)
    expect(settingsDraftDirty(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, theme: 'dark' })).toBe(true)
    expect(settingsDraftDirty(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, shuffleOptions: true })).toBe(false)
    const edited = {
      ...DEFAULT_SETTINGS,
      subjects: {
        ...DEFAULT_SETTINGS.subjects,
        english: { ...DEFAULT_SETTINGS.subjects.english!, branch: 'dev' },
      },
    }
    expect(subjectDraftDirty(DEFAULT_SETTINGS, edited, 'english')).toBe(true)
    expect(subjectDraftDirty(DEFAULT_SETTINGS, edited, 'it')).toBe(false)
    expect(settingsDraftDirty(DEFAULT_SETTINGS, edited)).toBe(true)
  })
})

describe('unsaved settings guard', () => {
  it('asks before closing only when the draft is dirty', () => {
    expect(shouldConfirmSettingsClose(false)).toBe(false)
    expect(shouldConfirmSettingsClose(true)).toBe(true)
  })
})
