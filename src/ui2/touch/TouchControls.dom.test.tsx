// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TouchControls } from './index'

afterEach(() => cleanup())

/** jsdom gives rect = 0, so padCenter = (maxRadius, maxRadius) = (44, 44). */
const CENTER = 44

function setup(overrides: Partial<Parameters<typeof TouchControls>[0]> = {}) {
  const onMove = vi.fn()
  const onInteract = vi.fn()
  const onJump = vi.fn()
  const utils = render(
    <TouchControls
      onMove={onMove}
      onInteract={onInteract}
      onJump={onJump}
      forceVisible
      {...overrides}
    />,
  )
  const pad = utils.container.querySelector('.n3d-touch-joystick') as HTMLElement
  return { ...utils, pad, onMove, onInteract, onJump }
}

describe('TouchControls', () => {
  it('emits normalized screen movement on pointer down/move and zero on release', () => {
    const { pad, onMove } = setup()
    fireEvent.pointerDown(pad, { pointerId: 1, clientX: CENTER + 44, clientY: CENTER })
    expect(pad.getAttribute('data-active')).toBe('true')
    expect(onMove).toHaveBeenLastCalledWith(1, 0)

    fireEvent.pointerMove(pad, { pointerId: 1, clientX: CENTER, clientY: CENTER - 44 })
    expect(onMove).toHaveBeenLastCalledWith(0, 1)

    fireEvent.pointerUp(pad, { pointerId: 1, clientX: CENTER, clientY: CENTER - 44 })
    expect(pad.getAttribute('data-active')).toBe('false')
    expect(onMove).toHaveBeenLastCalledWith(0, 0)
  })

  it('ignores a second concurrent pointer and releases on pointercancel', () => {
    const { pad, onMove } = setup()
    fireEvent.pointerDown(pad, { pointerId: 1, clientX: CENTER + 44, clientY: CENTER })
    fireEvent.pointerDown(pad, { pointerId: 2, clientX: CENTER - 44, clientY: CENTER })
    expect(onMove).toHaveBeenCalledTimes(1)
    fireEvent.pointerMove(pad, { pointerId: 2, clientX: CENTER - 44, clientY: CENTER })
    expect(onMove).toHaveBeenCalledTimes(1)
    fireEvent.pointerCancel(pad, { pointerId: 1 })
    expect(onMove).toHaveBeenLastCalledWith(0, 0)
  })

  it('wires Interact and Jump buttons with accessible names', () => {
    const { onInteract, onJump } = setup()
    const interact = screen.getByRole('button', { name: 'Interact (E)' })
    const jump = screen.getByRole('button', { name: 'Jump (Space)' })
    fireEvent.pointerDown(interact, { pointerId: 3, pointerType: 'touch' })
    fireEvent.pointerDown(jump, { pointerId: 4, pointerType: 'touch' })
    expect(onInteract).toHaveBeenCalledTimes(1)
    expect(onJump).toHaveBeenCalledTimes(1)
    // Keyboard activation (click with detail 0) works once.
    fireEvent.click(interact, { detail: 0 })
    expect(onInteract).toHaveBeenCalledTimes(2)
  })

  it('stays hidden when not forced and releases the stick when disabled', () => {
    const { container } = setup({ forceVisible: false })
    // jsdom has maxTouchPoints = 0 and no coarse pointer -> hidden.
    expect(container.querySelector('[data-touch-controls]')).toBeNull()

    const { container: disabledContainer } = setup({ enabled: false, forceVisible: true })
    expect(disabledContainer.querySelector('[data-touch-controls]')).toBeNull()

    const { pad, onMove, rerender } = setup()
    fireEvent.pointerDown(pad, { pointerId: 5, clientX: CENTER + 44, clientY: CENTER })
    expect(onMove).toHaveBeenCalledTimes(1)
    rerender(
      <TouchControls onMove={onMove} onInteract={() => {}} onJump={() => {}} enabled={false} forceVisible />,
    )
    expect(onMove).toHaveBeenLastCalledWith(0, 0)
  })
})
