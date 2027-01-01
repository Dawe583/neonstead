// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TitleScreen } from './TitleScreen'
import { PauseMenu } from './PauseMenu'
import { ConfirmDialog } from './ConfirmDialog'
import { EndingCard } from './EndingCard'
import { PhotoModeOverlay } from './PhotoModeOverlay'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('TitleScreen', () => {
  it('renders the wordmark, art and all actions, wiring callbacks', () => {
    const onContinue = vi.fn()
    const onNew = vi.fn()
    const onLoad = vi.fn()
    const onPreview = vi.fn()
    const { container } = render(
      <TitleScreen
        hasSave
        version="1.2.3"
        continueSummary="Day 04 · Chapter 02"
        onContinue={onContinue}
        onNew={onNew}
        onLoad={onLoad}
        onPreview={onPreview}
      />,
    )

    expect(screen.getByRole('heading', { level: 1, name: 'NEONSTEAD' })).toBeTruthy()
    expect(screen.getByText(/Build a home\. Hear the signal\./)).toBeTruthy()
    expect(screen.getByText('Day 04 · Chapter 02')).toBeTruthy()
    expect(screen.getByText('v1.2.3')).toBeTruthy()

    const art = container.querySelector('img')
    expect(art?.getAttribute('src')).toContain('ember-horizon.webp')
    expect(art?.getAttribute('alt')).toBe('')

    fireEvent.click(screen.getByRole('button', { name: /Continue expedition/ }))
    fireEvent.click(screen.getByRole('button', { name: /New expedition/ }))
    fireEvent.click(screen.getByRole('button', { name: /Load \/ Save slots/ }))
    fireEvent.click(screen.getByRole('button', { name: /Open visual preview colony/ }))
    expect(onContinue).toHaveBeenCalledOnce()
    expect(onNew).toHaveBeenCalledOnce()
    expect(onLoad).toHaveBeenCalledOnce()
    expect(onPreview).toHaveBeenCalledOnce()
  })

  it('disables Continue when there is no save and relabels New to Start', () => {
    const onContinue = vi.fn()
    render(<TitleScreen hasSave={false} onContinue={onContinue} onNew={vi.fn()} onLoad={vi.fn()} />)
    const continueButton = screen.getByRole('button', { name: /Continue expedition/ }) as HTMLButtonElement
    expect(continueButton.disabled).toBe(true)
    fireEvent.click(continueButton)
    expect(onContinue).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /Start expedition/ })).toBeTruthy()
  })

  it('shows an alert notice', () => {
    render(
      <TitleScreen hasSave={false} notice="Your save changed." onContinue={vi.fn()} onNew={vi.fn()} onLoad={vi.fn()} />,
    )
    expect(screen.getByRole('alert').textContent).toContain('Your save changed.')
  })
})

describe('PauseMenu', () => {
  const baseProps = {
    day: 3,
    chapter: 2,
    onResume: vi.fn(),
    onSettings: vi.fn(),
    onSave: vi.fn(),
    onExitToTitle: vi.fn(),
    onTogglePhoto: vi.fn(),
  }

  it('wires every menu action and shows the controls summary', () => {
    render(<PauseMenu {...baseProps} />)
    expect(screen.getByText(/Day 03 · Chapter 02/)).toBeTruthy()
    expect(screen.getByText('NEONSTEAD')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Resume expedition/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Settings/ }))
    fireEvent.click(screen.getByRole('button', { name: /Save expedition/ }))
    fireEvent.click(screen.getByRole('button', { name: /Photo mode/ }))
    fireEvent.click(screen.getByRole('button', { name: /Save & return to title/ }))
    expect(baseProps.onResume).toHaveBeenCalledOnce()
    expect(baseProps.onSettings).toHaveBeenCalledOnce()
    expect(baseProps.onSave).toHaveBeenCalledOnce()
    expect(baseProps.onTogglePhoto).toHaveBeenCalledOnce()
    expect(baseProps.onExitToTitle).toHaveBeenCalledOnce()

    // Controls summary lists all nine actions with keycaps.
    expect(screen.getByText('Interact')).toBeTruthy()
    expect(screen.getByText('Move up')).toBeTruthy()
    expect(screen.getAllByText('E').length).toBeGreaterThan(0)
  })

  it('reflects photo active state with aria-pressed', () => {
    const { rerender } = render(<PauseMenu {...baseProps} photoActive={false} />)
    const photoButton = screen.getByRole('button', { name: /Photo mode/ })
    expect(photoButton.getAttribute('aria-pressed')).toBe('false')
    rerender(<PauseMenu {...baseProps} photoActive />)
    expect(screen.getByRole('button', { name: /Exit photo mode/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('closes on Escape and traps Tab focus inside the dialog', () => {
    const onResume = vi.fn()
    render(<PauseMenu {...baseProps} onResume={onResume} />)
    const dialog = screen.getByRole('dialog')
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(onResume).toHaveBeenCalledOnce()

    // Re-render for the trap assertion (the Escape close is parent-controlled,
    // so the component stays mounted in this isolated test).
    const buttons = screen.getAllByRole('button')
    const last = buttons[buttons.length - 1]
    last.focus()
    fireEvent.keyDown(last, { key: 'Tab' })
    const first = screen.getByRole('button', { name: /Resume expedition/ })
    expect(document.activeElement).toBe(first)
  })

  it('isolates game keys from window listeners while a modal is open', () => {
    render(<PauseMenu {...baseProps} />)
    const onWindowKey = vi.fn()
    window.addEventListener('keydown', onWindowKey)
    try {
      fireEvent.keyDown(screen.getByRole('button', { name: /Resume expedition/ }), { code: 'KeyW', key: 'w' })
      fireEvent.keyDown(screen.getByRole('dialog'), { code: 'KeyA', key: 'a' })
      expect(onWindowKey).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('keydown', onWindowKey)
    }
  })
})

describe('ConfirmDialog', () => {
  it('renders content, confirms and cancels; danger focuses Cancel', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(
      <ConfirmDialog danger title="Delete it?" body="Gone forever." confirmLabel="Delete" onConfirm={onConfirm} onCancel={onCancel} />,
    )
    expect(screen.getByRole('heading', { name: 'Delete it?' })).toBeTruthy()
    expect(screen.getByText('Gone forever.')).toBeTruthy()
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    expect(document.activeElement).toBe(cancel)

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    fireEvent.click(cancel)
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('cancels on Escape and focuses Confirm for a normal prompt', () => {
    const onCancel = vi.fn()
    render(<ConfirmDialog title="Sure?" onConfirm={vi.fn()} onCancel={onCancel} />)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Confirm' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('renders nothing when open is false', () => {
    render(<ConfirmDialog open={false} title="Hidden" onConfirm={vi.fn()} onCancel={vi.fn()} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('EndingCard', () => {
  it('renders chapter content and continues', () => {
    const onContinue = vi.fn()
    render(
      <EndingCard
        chapter={2}
        title="Leave the porch light on."
        body="The caravan rolls in."
        unlocked="Caravan camp unlocked."
        nextLabel="Continue to Chapter 03"
        onContinue={onContinue}
      />,
    )
    expect(screen.getByText(/Chapter 02 complete/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Leave the porch light on.' })).toBeTruthy()
    expect(screen.getByText('The caravan rolls in.')).toBeTruthy()
    expect(screen.getByText('Caravan camp unlocked.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Continue to Chapter 03/ }))
    expect(onContinue).toHaveBeenCalledOnce()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onContinue).toHaveBeenCalledTimes(2)
  })
})

describe('PhotoModeOverlay', () => {
  it('wires zoom buttons, slider, pan pad and exit', () => {
    const onZoom = vi.fn()
    const onPan = vi.fn()
    const onExit = vi.fn()
    render(<PhotoModeOverlay zoom={1} onZoom={onZoom} onPan={onPan} onExit={onExit} />)

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(onZoom).toHaveBeenLastCalledWith(1.15)
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }))
    expect(onZoom).toHaveBeenLastCalledWith(0.85)

    const slider = screen.getByLabelText('Photo zoom') as HTMLInputElement
    fireEvent.input(slider, { target: { value: '1.6' } })
    expect(onZoom).toHaveBeenLastCalledWith(1.6)

    fireEvent.click(screen.getByRole('button', { name: 'Pan left' }))
    fireEvent.click(screen.getByRole('button', { name: 'Pan right' }))
    fireEvent.click(screen.getByRole('button', { name: 'Pan up' }))
    fireEvent.click(screen.getByRole('button', { name: 'Pan down' }))
    expect(onPan).toHaveBeenCalledWith(-1, 0)
    expect(onPan).toHaveBeenCalledWith(1, 0)
    expect(onPan).toHaveBeenCalledWith(0, -1)
    expect(onPan).toHaveBeenCalledWith(0, 1)

    fireEvent.click(screen.getByRole('button', { name: /Exit/ }))
    expect(onExit).toHaveBeenCalledOnce()
  })

  it('handles keyboard pan/zoom/reset/exit globally', () => {
    const onZoom = vi.fn()
    const onPan = vi.fn()
    const onExit = vi.fn()
    const onReset = vi.fn()
    render(<PhotoModeOverlay zoom={1} onZoom={onZoom} onPan={onPan} onExit={onExit} onReset={onReset} />)

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(onPan).toHaveBeenLastCalledWith(1, 0)
    fireEvent.keyDown(window, { key: 'ArrowUp' })
    expect(onPan).toHaveBeenLastCalledWith(0, -1)
    fireEvent.keyDown(window, { key: '=' })
    expect(onZoom).toHaveBeenLastCalledWith(1.15)
    fireEvent.keyDown(window, { key: '-' })
    expect(onZoom).toHaveBeenLastCalledWith(0.85)
    fireEvent.keyDown(window, { key: '0' })
    expect(onReset).toHaveBeenCalledOnce()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onExit).toHaveBeenCalledOnce()
  })

  it('clamps zoom to bounds', () => {
    const onZoom = vi.fn()
    render(<PhotoModeOverlay zoom={2.4} onZoom={onZoom} onPan={vi.fn()} onExit={vi.fn()} />)
    const inButton = screen.getByRole('button', { name: 'Zoom in' }) as HTMLButtonElement
    expect(inButton.disabled).toBe(true)
  })
})
