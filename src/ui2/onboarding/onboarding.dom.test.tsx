// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { newState } from '../../systems/state'
import { OnboardingCoach } from './OnboardingCoach'
import { ControlsHelpModal } from './ControlsHelpModal'

afterEach(cleanup)

describe('OnboardingCoach', () => {
  it('renders the live hint as a polite status and dismisses it', () => {
    const onDismiss = vi.fn()
    render(<OnboardingCoach state={newState()} dismissedHints={[]} onDismiss={onDismiss} />)
    const status = screen.getByRole('status', { name: /field guide hint/i })
    expect(status.getAttribute('data-coach-id')).toBe('move')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(status.textContent).toMatch(/W\/A\/S\/D/)
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(onDismiss).toHaveBeenCalledWith('move')
  })

  it('hides once the active hint is dismissed', () => {
    render(<OnboardingCoach state={newState()} dismissedHints={['move']} onDismiss={() => {}} />)
    expect(screen.queryByRole('status', { name: /field guide hint/i })).toBeNull()
  })

  it('opens and closes the accessible controls help modal', () => {
    const onOpenHelp = vi.fn()
    const onCloseHelp = vi.fn()
    const { rerender } = render(
      <OnboardingCoach
        state={newState()}
        dismissedHints={[]}
        onDismiss={() => {}}
        onOpenHelp={onOpenHelp}
        onCloseHelp={onCloseHelp}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Controls' }))
    expect(onOpenHelp).toHaveBeenCalledTimes(1)

    rerender(
      <OnboardingCoach
        state={newState()}
        dismissedHints={[]}
        onDismiss={() => {}}
        helpOpen
        onOpenHelp={onOpenHelp}
        onCloseHelp={onCloseHelp}
      />,
    )
    const dialog = screen.getByRole('dialog', { name: /field controls/i })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByText(/Press Escape to close/i)).toBeTruthy()
    expect(screen.getByText('Back to colony')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onCloseHelp).toHaveBeenCalledTimes(1)
  })
})

describe('ControlsHelpModal', () => {
  it('renders nothing while closed and lists all controls while open', () => {
    const { rerender } = render(<ControlsHelpModal open={false} onClose={() => {}} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    rerender(<ControlsHelpModal open onClose={() => {}} touch />)
    expect(screen.getByRole('dialog', { name: /field controls/i })).toBeTruthy()
    expect(screen.getByText('Field controls')).toBeTruthy()
    expect(screen.getByText('Drag / tap')).toBeTruthy()
    expect(screen.getByText(/F8/)).toBeTruthy()
  })
})
