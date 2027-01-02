import type { AppSettings } from '../types'

function sameList(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((item, index) => item === right[index])
}

export function subjectDraftDirty(initial: AppSettings, draft: AppSettings, subjectId: string): boolean {
  const before = initial.subjects[subjectId]
  const after = draft.subjects[subjectId]
  if (!before || !after) return before !== after
  return (
    before.owner !== after.owner ||
    before.repo !== after.repo ||
    before.branch !== after.branch ||
    before.treeRoot !== after.treeRoot ||
    !sameList(before.includes, after.includes) ||
    !sameList(before.excludes, after.excludes)
  )
}

export function settingsDraftDirty(initial: AppSettings, draft: AppSettings): boolean {
  if (
    initial.source !== draft.source ||
    initial.token !== draft.token ||
    initial.theme !== draft.theme ||
    initial.feedbackMode !== draft.feedbackMode ||
    initial.shuffleOptions !== draft.shuffleOptions
  ) {
    return true
  }
  const ids = new Set([...Object.keys(initial.subjects), ...Object.keys(draft.subjects)])
  for (const id of ids) {
    if (subjectDraftDirty(initial, draft, id)) return true
  }
  return false
}

export function shouldConfirmSettingsClose(isDirty: boolean): boolean {
  return isDirty
}
