// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { HudRoot, hudA11yAudit } from './index'
import { selectHud } from '../hudViewModel'
import { newState } from '../../systems/state'

afterEach(() => cleanup())

function renderHud(opts: { photo?: boolean; hud?: boolean; message?: boolean } = {}) {
  const state = newState()
  state.inventory.alloy = 7
  state.inventory.circuit = 3
  state.inventory.seed = 9
  state.inventory.crop = 2
  const hud = selectHud(state, {
    mode: 'play',
    prompt: null,
    message: opts.message === false ? null : { id: 1, speaker: 'Kael', text: 'Stay warm.' },
    toast: null,
  })
  return render(
    <HudRoot
      hud={hud}
      onInteract={() => {}}
      onDismissMessage={() => {}}
      onMenu={() => {}}
      onTogglePhoto={opts.photo ? () => {} : undefined}
      onToggleHud={opts.hud ? () => {} : undefined}
    />,
  )
}

describe('HudRoot responsive structure and a11y', () => {
  it('splits the top-right column into a quick-actions row and a resource row', () => {
    const { container } = renderHud({ photo: true, hud: true })
    const resources = screen.getByRole('group', { name: /resources and quick actions/i })
    expect(container.querySelector('.n3d-h-quickrow')).not.toBeNull()
    expect(container.querySelector('.n3d-h-resrow')).not.toBeNull()
    expect(within(resources).getByRole('group', { name: /quick actions/i })).toBeTruthy()
    expect(container.querySelectorAll('.n3d-h-resrow [data-resource]')).toHaveLength(4)
    expect(container.querySelectorAll('.n3d-h-quickactions button')).toHaveLength(3)
  })

  it('exposes accessible names for every interactive HUD button', () => {
    const { container } = renderHud({ photo: true, hud: true })
    const buttons = Array.from(container.querySelectorAll('button')) as HTMLButtonElement[]
    expect(buttons.length).toBeGreaterThan(2)
    const issues = hudA11yAudit(
      buttons.map(btn => ({
        name: btn.getAttribute('aria-label') || btn.textContent?.trim(),
        interactive: true,
        // CSS-enforced 44px floor in hud.css; not measurable in jsdom.
        targetPx: 44,
      })),
    )
    expect(issues).toEqual([])
  })

  it('keeps the dialog labelled and its dismiss control accessible', () => {
    renderHud()
    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-live')).toBe('polite')
    expect(dialog.getAttribute('aria-labelledby')).toBe('n3d-h-msg-speaker-1')
    expect(within(dialog).getByRole('button', { name: /dismiss message/i })).toBeTruthy()
  })
})
