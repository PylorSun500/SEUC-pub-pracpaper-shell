import { useEffect, type ReactNode } from 'react'
import { registerOverlay } from '../../lib/backStack'

type Props = {
  position: 'center' | 'top'
  title: string
  titleId: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  headerEnd?: ReactNode
  compact?: boolean
}

export function ModalSheet({
  position,
  title,
  titleId,
  onClose,
  children,
  footer,
  headerEnd,
  compact = false,
}: Props) {
  useEffect(() => registerOverlay(onClose), [onClose])

  const overlayClass = ['overlay', position === 'top' ? 'overlay-top' : '', compact ? 'overlay-compact' : '']
    .filter(Boolean)
    .join(' ')
  const sheetClass = ['modal-sheet', `modal-sheet-${position}`, compact ? 'modal-sheet-compact' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <div className={overlayClass} onClick={onClose} role="presentation">
      <div
        className={sheetClass}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <h2 id={titleId}>{title}</h2>
          {headerEnd}
        </header>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-sheet-footer">{footer}</div> : null}
      </div>
    </div>
  )
}
