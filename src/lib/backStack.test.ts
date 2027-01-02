import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  closeTopOverlay,
  hasOverlay,
  registerOverlay,
  resetOverlayStack,
  resolveBackAction,
} from './backStack'

afterEach(() => {
  resetOverlayStack()
})

describe('back stack priority', () => {
  it('closes the topmost overlay before leaving practice or summary', () => {
    expect(
      resolveBackAction({ overlayOpen: true, practiceActive: true, summaryOpen: false }),
    ).toBe('close-overlay')
    expect(
      resolveBackAction({ overlayOpen: true, practiceActive: false, summaryOpen: true }),
    ).toBe('close-overlay')
  })

  it('pauses practice, then leaves summary, then exits from home', () => {
    expect(
      resolveBackAction({ overlayOpen: false, practiceActive: true, summaryOpen: false }),
    ).toBe('pause-practice')
    expect(
      resolveBackAction({ overlayOpen: false, practiceActive: true, summaryOpen: true }),
    ).toBe('leave-summary')
    expect(
      resolveBackAction({ overlayOpen: false, practiceActive: false, summaryOpen: false }),
    ).toBe('exit-app')
  })

  it('closes only the topmost registered overlay', () => {
    const closeLower = vi.fn()
    const closeUpper = vi.fn()
    registerOverlay(closeLower)
    registerOverlay(closeUpper)
    expect(hasOverlay()).toBe(true)
    expect(closeTopOverlay()).toBe(true)
    expect(closeUpper).toHaveBeenCalledTimes(1)
    expect(closeLower).not.toHaveBeenCalled()
  })
})
