import { describe, expect, it } from 'vitest'
import { practiceClickAllowed } from './practiceInputGate'

describe('practice input gate', () => {
  it('ignores a click that arrives before settle unless practice saw a fresh pointerdown', () => {
    expect(practiceClickAllowed(1000, 1100, false)).toBe(false)
    expect(practiceClickAllowed(1000, 1100, true)).toBe(true)
    expect(practiceClickAllowed(1000, 1250, false)).toBe(true)
  })
})
