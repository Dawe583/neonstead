// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
// Import HudRoot through the public barrel to cover index.ts as well.
import { HudRoot } from './index'
import { MessageCard } from './MessageCard'
import { selectHud, type HudViewModel } from '../hudViewModel'
import { newState } from '../../systems/state'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

/** Complete HUD fixture built through the real selector with distinct resources. */
function makeHud(): HudViewModel {
  const state = newState()
  state.inventory.alloy = 7
  state.inventory.circuit = 3
  state.inventory.seed = 9
  state.inventory.crop = 2
  return selectHud(state, {
    mode: 'play',
    prompt: { label: 'Talk to Kael Vance', keyHint: 'E' },
    message: {
      id: 42,
      speaker: 'Kael Vance',
      text: 'The condenser is failing. Bring alloy from the stores.',
    },
    toast: 'Weather shifting over Ember Flats',
  })
}

describe('HudRoot', () => {
  it('renders objective, resources, vitals, hints, message and prompt', () => {
    const hud = makeHud()
    render(
      <HudRoot
        hud={hud}
        onInteract={() => {}}
        onDismissMessage={() => {}}
        onMenu={() => {}}
      />,
    )

    // Objective (role=status) with chapter + objective copy.
    const objective = screen.getByRole('status', { name: /Find Kael Vance/ })
    expect(objective.getAttribute('data-chapter')).toBe(String(hud.chapter))
    expect(objective.textContent).toMatch(/Objective · Ch\. 1/)

    // Resources with the distinct fixture values.
    const resources = screen.getByRole('group', { name: /resources and quick actions/i })
    expect(resources.textContent).toMatch(/7\s*Alloy/)
    expect(resources.textContent).toMatch(/3\s*Circuit/)
    expect(resources.textContent).toMatch(/9\s*Seed/)
    expect(resources.textContent).toMatch(/2\s*Crop/)

    // Vitals.
    expect(screen.getByText(`${hud.energy}/${hud.energyMax}`)).toBeTruthy()
    expect(screen.getByText(new RegExp(`Crew ${hud.crewCount}/${hud.crewMax}`))).toBeTruthy()
    expect(screen.getByText(hud.comfortLabel)).toBeTruthy()
    expect(screen.getByText(new RegExp(`Lv ${hud.level}`))).toBeTruthy()

    // Controls hint.
    const hints = screen.getByRole('group', { name: /keyboard controls/i })
    expect(hints.textContent).toMatch(/WASD/)
    expect(hints.textContent).toMatch(/interact/)
    expect(hints.textContent).toMatch(/Space/)
    expect(hints.textContent).toMatch(/menu/)

    // Toast status line.
    expect(screen.getByText('Weather shifting over Ember Flats')).toBeTruthy()

    // Message dialogue with full text available immediately (typewriter mirror).
    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-live')).toBe('polite')
    expect(dialog.getAttribute('aria-labelledby')).toContain('n3d-h-msg-speaker-42')
    expect(within(dialog).getByText('Kael Vance')).toBeTruthy()
    expect(within(dialog).getByText(/condenser is failing/i)).toBeTruthy()
  })

  it('clicking the prompt pill calls onInteract', () => {
    const onInteract = vi.fn()
    render(
      <HudRoot
        hud={makeHud()}
        onInteract={onInteract}
        onDismissMessage={() => {}}
        onMenu={() => {}}
      />,
    )

    const prompt = screen.getByRole('button', { name: /Interact: Talk to Kael Vance/ })
    expect(prompt.getAttribute('aria-keyshortcuts')).toBe('E')
    expect(prompt.querySelector('.n3d-prompt__key')?.textContent).toBe('E')
    fireEvent.click(prompt)
    expect(onInteract).toHaveBeenCalledTimes(1)
  })

  it('wires message dismiss, menu and optional view toggles', () => {
    const onDismiss = vi.fn()
    const onMenu = vi.fn()
    const onPhoto = vi.fn()
    const onHud = vi.fn()
    render(
      <HudRoot
        hud={makeHud()}
        onInteract={() => {}}
        onDismissMessage={onDismiss}
        onMenu={onMenu}
        onTogglePhoto={onPhoto}
        onToggleHud={onHud}
      />,
    )

    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /dismiss message/i }),
    )
    expect(onDismiss).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /open menu/i }))
    expect(onMenu).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /toggle photo mode/i }))
    fireEvent.click(screen.getByRole('button', { name: /toggle interface panels/i }))
    expect(onPhoto).toHaveBeenCalledTimes(1)
    expect(onHud).toHaveBeenCalledTimes(1)
  })

  it('renders on top of the L16 barrel primitives', () => {
    const { container } = render(
      <HudRoot
        hud={makeHud()}
        onInteract={() => {}}
        onDismissMessage={() => {}}
        onMenu={() => {}}
      />,
    )

    // Five L16 Panels: location, clock, objective, energy, message.
    expect(container.querySelectorAll('.nc-panel').length).toBe(5)
    // Seven L16 Chips: four resources + crew / comfort / level.
    expect(container.querySelectorAll('.nc-chip').length).toBe(7)
    // L16 Meter for energy.
    expect(container.querySelector('.nc-meter')).not.toBeNull()
    // Utility controls are L16 buttons carrying the legacy icon-button chrome.
    expect(container.querySelector('.nc-btn.n3d-iconbtn')).not.toBeNull()
    // Mapped icons render as L16 SVG marks.
    expect(container.querySelectorAll('svg').length).toBeGreaterThan(0)

    // The interaction pill stays the bespoke n3d-prompt control (key-cap layout).
    const prompt = container.querySelector('[data-hud-prompt]')
    expect(prompt?.classList.contains('n3d-prompt')).toBe(true)
    expect(prompt?.classList.contains('nc-btn')).toBe(false)
  })

  it('hides the prompt when the view model has none and hides toggles without handlers', () => {
    const hud = makeHud()
    hud.prompt = null
    render(
      <HudRoot
        hud={hud}
        onInteract={() => {}}
        onDismissMessage={() => {}}
        onMenu={() => {}}
      />,
    )
    expect(screen.queryByRole('button', { name: /Interact:/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /toggle photo mode/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /toggle interface panels/i })).toBeNull()
  })
})

describe('MessageCard typewriter', () => {
  it('keeps the full text for assistive tech while revealing a prefix visually', () => {
    vi.useFakeTimers()
    render(
      <MessageCard
        message={{ id: 7, speaker: 'Kael', text: 'Hello world' }}
        onDismiss={() => {}}
        tickMs={10}
        charsPerTick={1}
      />,
    )

    // Full text is in the DOM immediately (visually-hidden mirror).
    expect(screen.getByText('Hello world')).toBeTruthy()

    const visible = document.querySelector(
      '.n3d-message__text span[aria-hidden="true"]',
    )
    expect(visible?.textContent ?? '').toBe('')

    act(() => {
      vi.advanceTimersByTime(25)
    })
    // Ticks at 10ms and 20ms reveal two characters.
    expect(visible?.textContent?.startsWith('He')).toBe(true)
    expect(document.querySelector('.n3d-h-caret')).toBeTruthy()

    vi.clearAllTimers()
  })
})
