// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DialogueCard } from './DialogueCard'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const message = { id: 42, speaker: 'Kael Vance', text: 'The condenser is failing.' }

describe('DialogueCard', () => {
  it('keeps full text for assistive tech and reveals a typewriter prefix visually', () => {
    vi.useFakeTimers()
    render(<DialogueCard message={message} tickMs={10} charsPerTick={1} />)
    const dialog = screen.getByRole('dialog', { name: 'Kael Vance' })
    expect(dialog.getAttribute('aria-live')).toBe('polite')
    expect(screen.getByText(message.text)).toBeTruthy()

    const visible = dialog.querySelector('.n3d-dlg__visible')!
    expect(visible.getAttribute('aria-hidden')).toBe('true')
    expect(visible.textContent).toBe('')
    act(() => { vi.advanceTimersByTime(25) })
    expect(visible.textContent).toBe('Th')
    expect(dialog.querySelector('.n3d-dlg__caret')).toBeTruthy()
    act(() => { vi.advanceTimersByTime(500) })
    expect(visible.textContent).toBe(message.text)
    expect(dialog.querySelector('.n3d-dlg__caret')).toBeNull()
  })

  it('reveals immediately with reducedMotion and dismisses via button or Escape', () => {
    const onDismiss = vi.fn()
    render(<DialogueCard message={message} reducedMotion onDismiss={onDismiss} />)
    expect(document.querySelector('.n3d-dlg__visible')?.textContent).toBe(message.text)
    fireEvent.click(screen.getByRole('button', { name: /dismiss message/i }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onDismiss).toHaveBeenCalledTimes(2)
  })

  it('hides the dismiss control when no handler is supplied', () => {
    render(<DialogueCard message={message} />)
    expect(screen.queryByRole('button', { name: /dismiss/i })).toBeNull()
  })
})
