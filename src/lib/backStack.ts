export type BackContext = {
  overlayOpen: boolean
  practiceActive: boolean
  summaryOpen: boolean
}

export type BackResult = 'close-overlay' | 'pause-practice' | 'leave-summary' | 'exit-app'

const overlayClosers: Array<() => void> = []

export function resolveBackAction(context: BackContext): BackResult {
  if (context.overlayOpen) return 'close-overlay'
  if (context.summaryOpen) return 'leave-summary'
  if (context.practiceActive) return 'pause-practice'
  return 'exit-app'
}

export function registerOverlay(close: () => void): () => void {
  overlayClosers.push(close)
  return () => {
    const index = overlayClosers.lastIndexOf(close)
    if (index >= 0) overlayClosers.splice(index, 1)
  }
}

export function hasOverlay(): boolean {
  return overlayClosers.length > 0
}

export function closeTopOverlay(): boolean {
  const close = overlayClosers[overlayClosers.length - 1]
  if (!close) return false
  close()
  return true
}

export function resetOverlayStack(): void {
  overlayClosers.length = 0
}
