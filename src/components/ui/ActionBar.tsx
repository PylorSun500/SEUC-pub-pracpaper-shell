import type { ReactNode } from 'react'

type Props = {
  variant: 'fixed' | 'sheet'
  children: ReactNode
}

export function ActionBar({ variant, children }: Props) {
  return <div className={`action-bar action-bar-${variant}`}>{children}</div>
}
