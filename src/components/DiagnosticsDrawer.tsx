import type { ParseWarning } from '../types'
import { Icon } from './Icon'
import { ModalSheet } from './ui/ModalSheet'

type Props = {
  open: boolean
  warnings: ParseWarning[]
  onClose: () => void
}

export function DiagnosticsDrawer({ open, warnings, onClose }: Props) {
  if (!open) return null
  return (
    <ModalSheet
      position="top"
      title="格式问题"
      titleId="diagnostics-title"
      onClose={onClose}
      headerEnd={
        <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭格式问题">
          <Icon name="close" size={18} />
        </button>
      }
    >
      {warnings.length === 0 ? null : (
        <ul className="warn-list">
          {warnings.map((warning, index) => (
            <li key={`${warning.filePath}-${index}`}>
              <strong>{warning.filePath}</strong>
              <span>{warning.message}</span>
            </li>
          ))}
        </ul>
      )}
    </ModalSheet>
  )
}
