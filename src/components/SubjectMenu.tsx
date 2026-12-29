import { useEffect, useId, useRef, useState } from 'react'
import { SUBJECTS, type SubjectId } from '../lib/subjects'
import { Icon } from './Icon'

type Props = {
  subject: SubjectId
  onSwitch: (id: SubjectId) => void
}

export function SubjectMenu({ subject, onSwitch }: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const current = SUBJECTS.find((item) => item.id === subject) ?? SUBJECTS[0]!

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="subject-menu" ref={rootRef}>
      <button
        type="button"
        className="subject-menu-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((prev) => !prev)}
      >
        {current.label}
        <Icon name="chevron" size={16} />
      </button>
      {open ? (
        <div className="subject-menu-list" id={menuId} role="menu" aria-label="科目">
          {SUBJECTS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitemradio"
              aria-checked={item.id === subject}
              className={item.id === subject ? 'active' : ''}
              onClick={() => {
                onSwitch(item.id)
                setOpen(false)
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
