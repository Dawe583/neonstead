// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { ZONES, type Zone } from '../../data/world'
import { newState } from '../../systems/state'
import { createMapViewModel } from './mapViewModel'
import { Minimap } from './Minimap'
import { SectorAtlasModal } from './SectorAtlasModal'

const ZONE_KEYS = Object.keys(ZONES) as Zone[]

afterEach(() => {
  cleanup()
  document.body.style.overflow = ''
})

describe('Minimap', () => {
  it('renders a crisp svg map, progress and compass', () => {
    const vm = createMapViewModel(newState())
    const { container } = render(<Minimap vm={vm} onOpen={() => {}} />)
    const svg = container.querySelector('svg.n3d-map-scene')
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute('viewBox')).toBe('0 0 200 160')
    expect(container.querySelector('.n3d-map-compass')).not.toBeNull()
    expect(container.textContent).toContain('01 / 06')
    // 83 site circles + 1 player halo circle; structures are unbuilt on a fresh state.
    expect(container.querySelectorAll('.n3d-map-site').length).toBe(83)
  })

  it('opens the atlas from click and is keyboard-focusable as a real button', () => {
    const onOpen = vi.fn()
    const vm = createMapViewModel(newState())
    const { container } = render(<Minimap vm={vm} onOpen={onOpen} />)
    const stage = container.querySelector<HTMLButtonElement>('.n3d-map-minimap__stage')
    expect(stage).not.toBeNull()
    expect(stage?.tagName).toBe('BUTTON')
    expect(stage?.type).toBe('button')
    stage?.focus()
    expect(document.activeElement).toBe(stage)
    fireEvent.click(stage as HTMLButtonElement)
    expect(onOpen).toHaveBeenCalledTimes(1)

    const expand = screen.getByRole('button', { name: 'Open sector atlas' })
    fireEvent.click(expand)
    expect(onOpen).toHaveBeenCalledTimes(2)
  })
})

describe('SectorAtlasModal', () => {
  it('renders nothing when closed', () => {
    const vm = createMapViewModel(newState())
    render(<SectorAtlasModal open={false} onClose={() => {}} vm={vm} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('renders the dialog, six sectors, legend and closes via the close button', async () => {
    const onClose = vi.fn()
    const vm = createMapViewModel(newState())
    render(<SectorAtlasModal open onClose={onClose} vm={vm} />)

    const dialog = await screen.findByRole('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.getAttribute('aria-labelledby')).toBe('n3d-map-atlas-title')
    expect(document.querySelectorAll('.n3d-map-zonelist__row').length).toBe(6)
    expect(screen.getByText('Sectors')).toBeTruthy()
    expect(document.querySelector('.n3d-map-legend')).not.toBeNull()
    expect(document.querySelectorAll('.n3d-map-legend__item').length).toBe(6)

    // Close button receives focus on open.
    await new Promise(resolve => setTimeout(resolve, 5))
    const close = screen.getByRole('button', { name: 'Close sector atlas' })
    expect(document.activeElement).toBe(close)

    fireEvent.click(close)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on Escape and stops the event from reaching window', () => {
    const onClose = vi.fn()
    const vm = createMapViewModel(newState())
    render(<SectorAtlasModal open onClose={onClose} vm={vm} />)
    const close = screen.getByRole('button', { name: 'Close sector atlas' })
    const windowKey = vi.fn()
    window.addEventListener('keydown', windowKey)
    fireEvent.keyDown(close, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    // React stopPropagation prevents the native event bubbling to window.
    expect(windowKey).not.toHaveBeenCalled()
    window.removeEventListener('keydown', windowKey)
  })

  it('traps Tab focus inside the dialog (wraps at both ends)', async () => {
    const vm = createMapViewModel(newState())
    render(<SectorAtlasModal open onClose={() => {}} vm={vm} />)
    await new Promise(resolve => setTimeout(resolve, 5))

    const close = screen.getByRole('button', { name: 'Close sector atlas' })
    const zoneRows = Array.from(document.querySelectorAll<HTMLButtonElement>('.n3d-map-zonelist__row'))
    const lastZone = zoneRows[zoneRows.length - 1] as HTMLButtonElement
    expect(zoneRows).toHaveLength(6)

    // Forward Tab on the last focusable wraps to the close button.
    lastZone.focus()
    fireEvent.keyDown(lastZone, { key: 'Tab' })
    expect(document.activeElement).toBe(close)

    // Shift+Tab on the first focusable wraps to the last zone button.
    close.focus()
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(lastZone)
  })

  it('selects a sector from the list and shows its detail', () => {
    const vm = createMapViewModel(newState())
    render(<SectorAtlasModal open onClose={() => {}} vm={vm} />)
    const strand = screen.getByRole('button', { name: /Saltstrand Flats/ })
    fireEvent.click(strand)
    expect(strand.getAttribute('aria-pressed')).toBe('true')
    // The detail panel renders the selected sector's weather + blurb.
    const detail = document.querySelector('.n3d-map-atlas__detail-card')
    expect(detail?.textContent).toContain('Saltstrand Flats')
    expect(detail?.textContent).toContain('Tomorrow night')
  })

  it('lists travel destinations and calls onTravel with the zone id', () => {
    const state = newState()
    state.structures.push('relay')
    state.discovered = [...ZONE_KEYS]
    const vm = createMapViewModel(state)
    const onTravel = vi.fn()
    const { container } = render(
      <SectorAtlasModal open onClose={() => {}} vm={vm} onTravel={onTravel} />,
    )

    const routeList = container.querySelector('.n3d-map-routelist') as HTMLElement
    const saltRoute = within(routeList).getByRole('button', { name: /Saltstrand Flats/ })
    fireEvent.click(saltRoute)
    expect(onTravel).toHaveBeenCalledWith('strand')
    expect(onTravel).toHaveBeenCalledTimes(1)
  })

  it('disables travel rows when no onTravel handler is supplied', () => {
    const state = newState()
    state.structures.push('relay')
    state.discovered = [...ZONE_KEYS]
    const vm = createMapViewModel(state)
    const { container } = render(<SectorAtlasModal open onClose={() => {}} vm={vm} />)
    const routeList = container.querySelector('.n3d-map-routelist') as HTMLElement
    const saltRoute = within(routeList).getByRole('button', { name: /Saltstrand Flats/ }) as HTMLButtonElement
    expect(saltRoute.disabled).toBe(true)
  })
})
