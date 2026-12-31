import type { PracticeMode, Question } from '../types'

export type SessionStatus = 'idle' | 'active' | 'paused'

export type SessionAnswer = {
  given: string
  revealed: boolean
  correct?: boolean
  detail?: string
}

export type PracticeSnapshot = {
  questions: Question[]
  mode: PracticeMode
  index: number
  shuffleOptions: boolean
  answers: Record<string, SessionAnswer>
  draft: string
  multi: string[]
  blanks: string[]
  order: string[]
  done: boolean
  updatedAt: number
}

export type PracticeSessionState = {
  status: SessionStatus
  snapshot: PracticeSnapshot | null
}

export type PracticeSessionEvent =
  | { type: 'START_NEW'; snapshot: Omit<PracticeSnapshot, 'updatedAt'> & { updatedAt?: number } }
  | { type: 'UPDATE_SESSION'; patch: Partial<Omit<PracticeSnapshot, 'questions' | 'mode' | 'shuffleOptions'>> }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'COMPLETE' }
  | { type: 'DISCARD' }
  | { type: 'HYDRATE_ON_LAUNCH'; stored: PracticeSessionState | null }

export const IDLE_SESSION: PracticeSessionState = { status: 'idle', snapshot: null }

function stamp(snapshot: PracticeSnapshot, updatedAt = Date.now()): PracticeSnapshot {
  return { ...snapshot, updatedAt }
}

export function reducePracticeSession(
  state: PracticeSessionState,
  event: PracticeSessionEvent,
): PracticeSessionState {
  switch (event.type) {
    case 'START_NEW':
      return {
        status: 'active',
        snapshot: stamp({
          ...event.snapshot,
          index: 0,
          updatedAt: event.snapshot.updatedAt ?? Date.now(),
        }),
      }
    case 'UPDATE_SESSION':
      if (state.status !== 'active' || !state.snapshot) return state
      return {
        status: 'active',
        snapshot: stamp({ ...state.snapshot, ...event.patch }),
      }
    case 'PAUSE':
      if (state.status !== 'active' || !state.snapshot) return state
      return { status: 'paused', snapshot: stamp(state.snapshot) }
    case 'RESUME':
      if (state.status !== 'paused' || !state.snapshot) return state
      return { status: 'active', snapshot: stamp(state.snapshot) }
    case 'COMPLETE':
    case 'DISCARD':
      return IDLE_SESSION
    case 'HYDRATE_ON_LAUNCH': {
      const stored = event.stored
      if (!stored || stored.status === 'idle' || !stored.snapshot) return IDLE_SESSION
      if (stored.status === 'active') {
        return { status: 'paused', snapshot: stored.snapshot }
      }
      return { status: 'paused', snapshot: stored.snapshot }
    }
    default:
      return state
  }
}

export function keepSessionOnBankSync(state: PracticeSessionState): PracticeSessionState {
  return state
}
