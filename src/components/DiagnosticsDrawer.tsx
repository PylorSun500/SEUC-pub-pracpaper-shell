import { useEffect } from 'react'
import type { ParseWarning } from '../types'
import { Icon } from './Icon'

type Props = {
  open: boolean
  warnings: ParseWarning[]
  onClose: () => void
}

export function DiagnosticsDrawer({ open, warnings, onClose }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="overlay overlay-drawer" onClick={onClose} role="presentation">
      <aside className="drawer" onClick={(event) => event.stopPropagation()}>
        <header className="modal-head">
          <h2>格式校验提示</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <Icon name="close" size={18} />
          </button>
        </header>
        {warnings.length === 0 ? (
          <p className="hint">当前题库没有发现格式问题。</p>
        ) : (
          <ul className="warn-list">
            {warnings.map((warning, index) => (
              <li key={`${warning.filePath}-${index}`}>
                <strong>{warning.filePath}</strong>
                <span>{warning.message}</span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  )
}
