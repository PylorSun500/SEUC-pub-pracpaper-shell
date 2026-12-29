import type { ReactNode } from 'react'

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

const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

export function Icon({ name, solid = false, size = 20, className }: Props) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {iconPath(name, solid)}
    </svg>
  )
}

function iconPath(name: IconName, solid: boolean): ReactNode {
  switch (name) {
    case 'settings':
      return (
        <>
          <path
            d="M10.2 3.8h3.6l.4 2.1 1.8.8 1.8-1.2 2.5 2.5-1.2 1.8.8 1.8 2.1.4v3.6l-2.1.4-.8 1.8 1.2 1.8-2.5 2.5-1.8-1.2-1.8.8-.4 2.1h-3.6l-.4-2.1-1.8-.8-1.8 1.2-2.5-2.5 1.2-1.8-.8-1.8-2.1-.4v-3.6l2.1-.4.8-1.8-1.2-1.8 2.5-2.5 1.8 1.2 1.8-.8.4-2.1Z"
            {...STROKE}
          />
          <circle cx="12" cy="12" r="3.1" {...STROKE} />
        </>
      )
    case 'check-list':
      return (
        <>
          <path d="M9 7h11M9 12h11M9 17h11" {...STROKE} />
          <path d="M4 7.2 5.2 8.4 7.4 6" {...STROKE} />
          <path d="M4 12.2 5.2 13.4 7.4 11" {...STROKE} />
          <path d="M4 17.2 5.2 18.4 7.4 16" {...STROKE} />
        </>
      )
    case 'exit':
      return (
        <>
          <path d="M10 5H6.8A1.8 1.8 0 0 0 5 6.8v10.4A1.8 1.8 0 0 0 6.8 19H10" {...STROKE} />
          <path d="M10 12h9M16 8.5 19.5 12 16 15.5" {...STROKE} />
        </>
      )
    case 'prev':
      return <path d="M14.5 6 9 12l5.5 6" {...STROKE} />
    case 'next':
      return <path d="M9.5 6 15 12l-5.5 6" {...STROKE} />
    case 'grid':
      return (
        <>
          <rect x="4" y="4" width="6.5" height="6.5" rx="1.4" {...STROKE} />
          <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4" {...STROKE} />
          <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4" {...STROKE} />
          <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4" {...STROKE} />
        </>
      )
    case 'bookmark':
      return solid ? (
        <path
          d="M7 4.8h10A1.2 1.2 0 0 1 18.2 6v13.1L12 15.6 5.8 19.1V6A1.2 1.2 0 0 1 7 4.8Z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      ) : (
        <path d="M7 4.8h10A1.2 1.2 0 0 1 18.2 6v13.1L12 15.6 5.8 19.1V6A1.2 1.2 0 0 1 7 4.8Z" {...STROKE} />
      )
    case 'mastered':
      return solid ? (
        <>
          <circle cx="12" cy="12" r="8.2" fill="currentColor" />
          <path d="M8.4 12.2 10.8 14.6 15.7 9.4" fill="none" stroke="var(--card)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="8.2" {...STROKE} />
          <path d="M8.4 12.2 10.8 14.6 15.7 9.4" {...STROKE} />
        </>
      )
    case 'check':
      return <path d="M5.5 12.4 9.6 16.4 18.5 7.6" {...STROKE} />
    case 'cross':
      return <path d="M7 7 17 17M17 7 7 17" {...STROKE} />
    case 'sync':
      return (
        <>
          <path d="M19.2 12A7.2 7.2 0 0 1 7.1 17.1" {...STROKE} />
          <path d="M4.8 12A7.2 7.2 0 0 1 16.9 6.9" {...STROKE} />
          <path d="M16.2 4.6v3.2h3.2M7.8 19.4v-3.2H4.6" {...STROKE} />
        </>
      )
    case 'close':
      return <path d="M7 7 17 17M17 7 7 17" {...STROKE} />
    case 'sun':
      return (
        <>
          <circle cx="12" cy="12" r="3.4" {...STROKE} />
          <path d="M12 3.6v1.8M12 18.6v1.8M4.8 4.8l1.3 1.3M17.9 17.9l1.3 1.3M3.6 12h1.8M18.6 12h1.8M4.8 19.2l1.3-1.3M17.9 6.1l1.3-1.3" {...STROKE} />
        </>
      )
    case 'moon':
      return <path d="M16.8 14.6A6.6 6.6 0 0 1 9.4 7.2 6.7 6.7 0 1 0 16.8 14.6Z" {...STROKE} />
    case 'eye':
      return (
        <>
          <path d="M3.5 12S6.8 6.8 12 6.8 20.5 12 20.5 12 17.2 17.2 12 17.2 3.5 12 3.5 12Z" {...STROKE} />
          <circle cx="12" cy="12" r="2.3" {...STROKE} />
        </>
      )
    case 'eye-off':
      return (
        <>
          <path d="M4 5.2 19.8 19" {...STROKE} />
          <path d="M9.2 9.4A3.2 3.2 0 0 0 12 15.2c.6 0 1.2-.2 1.7-.5" {...STROKE} />
          <path d="M6.2 7.4C4.4 8.8 3.5 12 3.5 12S6.8 17.2 12 17.2c1.5 0 2.8-.4 4-1" {...STROKE} />
          <path d="M10.2 6.9A8 8 0 0 1 12 6.8c5.2 0 8.5 5.2 8.5 5.2a14 14 0 0 1-2.2 2.7" {...STROKE} />
        </>
      )
    case 'lock':
      return (
        <>
          <rect x="6.2" y="10.4" width="11.6" height="8.4" rx="1.8" {...STROKE} />
          <path d="M8.6 10.4V8.2a3.4 3.4 0 0 1 6.8 0v2.2" {...STROKE} />
        </>
      )
    case 'external':
      return (
        <>
          <path d="M10 6.5H7.2A1.7 1.7 0 0 0 5.5 8.2v8.6A1.7 1.7 0 0 0 7.2 18.5h8.6a1.7 1.7 0 0 0 1.7-1.7V14" {...STROKE} />
          <path d="M13 5.5h5.5V11M18.2 5.8 11 13" {...STROKE} />
        </>
      )
    case 'chevron':
      return <path d="M9.5 6 15 12l-5.5 6" {...STROKE} />
  }
}
