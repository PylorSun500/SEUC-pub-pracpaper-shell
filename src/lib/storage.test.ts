import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IDLE_SESSION } from './practiceSessionMachine'
import {
  importBackup,
  loadPracticeSession,
  normalizeProgress,
  normalizeSettings,
  safeSetItem,
} from './storage'
import { DEFAULT_SETTINGS } from './storage'

function memoryStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value)
    },
    removeItem: (key: string) => {
      data.delete(key)
    },
  }
}

describe('practice session loading', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('drops a malformed snapshot', () => {
    localStorage.setItem('quiz-practice-session:it', JSON.stringify({ status: 'paused', snapshot: {} }))
    expect(loadPracticeSession('it')).toEqual(IDLE_SESSION)
  })

  it('clamps an out-of-range index', () => {
    localStorage.setItem(
      'quiz-practice-session:it',
      JSON.stringify({
        status: 'paused',
        snapshot: {
          questions: [{ id: 'q1' }, { id: 'q2' }],
          answers: {},
          index: 9,
          mode: 'wrong',
        },
      }),
    )
    const loaded = loadPracticeSession('it')
    expect(loaded.status).toBe('paused')
    expect(loaded.snapshot?.index).toBe(1)
    expect(loaded.snapshot?.mode).toBe('sequential')
  })
})

describe('backup import sanitizing', () => {
  it('normalizes malformed progress and subject settings', () => {
    const imported = importBackup(
      JSON.stringify({
        progress: { records: null, wrongIds: 'nope', bookmarkIds: ['a', 2] },
        settings: {
          source: 'github',
          token: 'imported-token',
          subjects: { it: null, english: { owner: 'Acme', includes: 'bad' } },
        },
      }),
    )
    expect(imported.progress).toEqual({
      records: {},
      wrongIds: [],
      bookmarkIds: ['a'],
      masteredIds: [],
    })
    expect(imported.settings?.token).toBe('')
    expect(imported.settings?.subjects.it.owner).toBe(DEFAULT_SETTINGS.subjects.it.owner)
    expect(imported.settings?.subjects.english.owner).toBe('Acme')
    expect(imported.settings?.subjects.english.includes.length).toBeGreaterThan(0)
    expect(imported.settings?.subjects.politics.repo).toBeTruthy()
  })

  it('keeps progress arrays and records when they are valid', () => {
    expect(
      normalizeProgress({
        records: { q1: { questionId: 'q1' } },
        wrongIds: ['q1'],
        bookmarkIds: [],
        masteredIds: [],
      }).wrongIds,
    ).toEqual(['q1'])
    expect(normalizeSettings({ subjects: { it: { repo: 'Quiz' } } }, 'device').subjects.it.repo).toBe('Quiz')
  })
})

describe('safeSetItem', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('swallows quota failures', () => {
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError')
      },
    })
    expect(() => safeSetItem('quiz-practice-settings', '{}')).not.toThrow()
  })
})
