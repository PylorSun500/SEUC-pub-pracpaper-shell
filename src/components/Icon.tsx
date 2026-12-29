import bookmarkFill from '../icons/bookmark-fill.svg?raw'
import bookmark from '../icons/bookmark.svg?raw'
import checkCircleFill from '../icons/check_circle-fill.svg?raw'
import checkCircle from '../icons/check_circle.svg?raw'
import check from '../icons/check.svg?raw'
import checklist from '../icons/checklist.svg?raw'
import chevronLeft from '../icons/chevron_left.svg?raw'
import chevronRight from '../icons/chevron_right.svg?raw'
import close from '../icons/close.svg?raw'
import darkMode from '../icons/dark_mode.svg?raw'
import gridView from '../icons/grid_view.svg?raw'
import lightMode from '../icons/light_mode.svg?raw'
import lock from '../icons/lock.svg?raw'
import logout from '../icons/logout.svg?raw'
import openInNew from '../icons/open_in_new.svg?raw'
import settings from '../icons/settings.svg?raw'
import sync from '../icons/sync.svg?raw'
import visibilityOff from '../icons/visibility_off.svg?raw'
import visibility from '../icons/visibility.svg?raw'

export type IconName =
  | 'settings'
  | 'check-list'
  | 'exit'
  | 'prev'
  | 'next'
  | 'grid'
  | 'bookmark'
  | 'mastered'
  | 'check'
  | 'cross'
  | 'sync'
  | 'close'
  | 'sun'
  | 'moon'
  | 'eye'
  | 'eye-off'
  | 'lock'
  | 'external'
  | 'chevron'

type Props = {
  name: IconName
  solid?: boolean
  size?: number
  className?: string
}

const ICONS: Record<IconName, string> = {
  settings,
  'check-list': checklist,
  exit: logout,
  prev: chevronLeft,
  next: chevronRight,
  grid: gridView,
  bookmark,
  mastered: checkCircle,
  check,
  cross: close,
  sync,
  close,
  sun: lightMode,
  moon: darkMode,
  eye: visibility,
  'eye-off': visibilityOff,
  lock,
  external: openInNew,
  chevron: chevronRight,
}

const SOLID_ICONS: Partial<Record<IconName, string>> = {
  bookmark: bookmarkFill,
  mastered: checkCircleFill,
}

function iconMarkup(name: IconName, solid: boolean): string {
  const svg = (solid && SOLID_ICONS[name]) || ICONS[name]
  return svg.replace(/^<svg\b[^>]*>/, '').replace(/<\/svg>\s*$/, '')
}

export function Icon({ name, solid = false, size = 20, className }: Props) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 -960 960 960"
      aria-hidden="true"
      focusable="false"
      fill="currentColor"
      dangerouslySetInnerHTML={{ __html: iconMarkup(name, solid) }}
    />
  )
}
