export const PRACTICE_SETTLE_MS = 250

export function practiceClickAllowed(
  mountedAt: number,
  now: number,
  sawFreshPointerDown: boolean,
  settleMs = PRACTICE_SETTLE_MS,
): boolean {
  return sawFreshPointerDown || now - mountedAt >= settleMs
}
