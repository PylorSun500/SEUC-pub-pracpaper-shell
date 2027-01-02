/** @vitest-environment jsdom */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { closeTopOverlay, resetOverlayStack } from '../../lib/backStack'
import { ModalSheet } from './ModalSheet'

let root: Root | null = null
let host: HTMLDivElement | null = null

afterEach(() => {
  act(() => {
    root?.unmount()
  })
  host?.remove()
  root = null
  host = null
  resetOverlayStack()
})

function renderSheet(onClose: () => void) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => {
    root?.render(
      <ModalSheet position="center" title="设置" titleId="settings-title" onClose={onClose}>
        <p>内容</p>
      </ModalSheet>,
    )
  })
}

describe('ModalSheet', () => {
  it('registers with the back stack so the topmost sheet can close', () => {
    const onClose = vi.fn()
    renderSheet(onClose)
    act(() => {
      closeTopOverlay()
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on backdrop click and ignores clicks inside the sheet', () => {
    const onClose = vi.fn()
    renderSheet(onClose)
    const overlay = host?.querySelector('.overlay')
    const sheet = host?.querySelector('.modal-sheet')
    expect(overlay).toBeTruthy()
    expect(sheet).toBeTruthy()
    act(() => {
      sheet?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(onClose).not.toHaveBeenCalled()
    act(() => {
      overlay?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
