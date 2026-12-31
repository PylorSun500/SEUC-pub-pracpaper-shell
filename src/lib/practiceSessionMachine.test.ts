import { describe, expect, it } from 'vitest'
import type { Question } from '../types'
import {
  IDLE_SESSION,
  keepSessionOnBankSync,
  reducePracticeSession,
  type PracticeSessionState,
  type PracticeSnapshot,
} from './practiceSessionMachine'

function question(id: string): Question {
  return {
    id,
    filePath: 'a.md',
    chapter: '章',
    section: '节',
    sectionTitle: '节',
    type: 'single',
    number: 1,
    answerKey: '选1',
    stem: '题',
    options: [
      { key: 'A', text: '甲' },
      { key: 'B', text: '乙' },
    ],
    blanks: 0,
    steps: [],
    answer: 'B',
  }
}

function snapshot(overrides: Partial<PracticeSnapshot> = {}): PracticeSnapshot {
  return {
    questions: [question('q1'), question('q2')],
    mode: 'sequential',
    index: 0,
    shuffleOptions: false,
    answers: {},
    draft: '',
    multi: [],
    blanks: [],
    order: [],
    done: false,
    updatedAt: 1,
    ...overrides,
  }
}

describe('practice session machine', () => {
  it('moves idle to active to paused to active to idle', () => {
    const started = reducePracticeSession(IDLE_SESSION, { type: 'START_NEW', snapshot: snapshot() })
    expect(started.status).toBe('active')
    expect(started.snapshot?.index).toBe(0)

    const updated = reducePracticeSession(started, {
      type: 'UPDATE_SESSION',
      patch: { index: 1, answers: { q1: { given: 'B', revealed: true, correct: true } } },
    })
    expect(updated.snapshot?.index).toBe(1)
    expect(updated.snapshot?.answers.q1?.given).toBe('B')

    const paused = reducePracticeSession(updated, { type: 'PAUSE' })
    expect(paused.status).toBe('paused')
    expect(paused.snapshot?.index).toBe(1)

    const resumed = reducePracticeSession(paused, { type: 'RESUME' })
    expect(resumed.status).toBe('active')
    expect(resumed.snapshot?.answers.q1?.revealed).toBe(true)

    const done = reducePracticeSession(resumed, { type: 'COMPLETE' })
    expect(done).toEqual(IDLE_SESSION)
  })

  it('turns a persisted active session into paused on launch', () => {
    const stored: PracticeSessionState = { status: 'active', snapshot: snapshot({ index: 1 }) }
    const hydrated = reducePracticeSession(IDLE_SESSION, { type: 'HYDRATE_ON_LAUNCH', stored })
    expect(hydrated.status).toBe('paused')
    expect(hydrated.snapshot?.index).toBe(1)
  })

  it('discards a paused session', () => {
    const paused = reducePracticeSession(
      { status: 'paused', snapshot: snapshot() },
      { type: 'DISCARD' },
    )
    expect(paused).toEqual(IDLE_SESSION)
  })

  it('lets START_NEW overwrite a paused session', () => {
    const paused: PracticeSessionState = { status: 'paused', snapshot: snapshot({ index: 1 }) }
    const started = reducePracticeSession(paused, {
      type: 'START_NEW',
      snapshot: snapshot({ questions: [question('q9')], mode: 'shuffled' }),
    })
    expect(started.status).toBe('active')
    expect(started.snapshot?.index).toBe(0)
    expect(started.snapshot?.questions[0]?.id).toBe('q9')
    expect(started.snapshot?.mode).toBe('shuffled')
  })

  it('leaves a paused snapshot unchanged when the bank is synced', () => {
    const paused: PracticeSessionState = {
      status: 'paused',
      snapshot: snapshot({
        index: 1,
        answers: { q1: { given: 'A', revealed: true, correct: false } },
      }),
    }
    const afterSync = keepSessionOnBankSync(paused)
    expect(afterSync).toBe(paused)
    expect(afterSync.snapshot?.questions.map((item) => item.id)).toEqual(['q1', 'q2'])
    expect(afterSync.snapshot?.answers.q1?.given).toBe('A')
  })
})
