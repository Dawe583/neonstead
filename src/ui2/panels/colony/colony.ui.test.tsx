// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { newState } from '../../../systems/state'
import { ColonyPlansPanel } from './ColonyPlansPanel'
import { CrewPanel } from './CrewPanel'
import { FieldPackPanel } from './FieldPackPanel'

afterEach(() => cleanup())

describe('ColonyPlansPanel', () => {
  it('renders all 8 facilities with disabled build buttons in a fresh state', () => {
    const onBuild = vi.fn()
    const onUpgrade = vi.fn()
    render(<ColonyPlansPanel state={newState()} onClose={() => undefined} onBuild={onBuild} onUpgrade={onUpgrade} />)

    expect(screen.getByRole('dialog', { name: /colony plans/i })).toBeTruthy()
    for (const name of [
      'Field Habitat', 'Water Condenser', 'Signal Relay', 'Scrap Foundry',
      'Sky Scanner', 'Glowhouse', 'Maglev Station', 'Surveyor’s Lodge',
    ]) {
      expect(screen.getByRole('heading', { name })).toBeTruthy()
    }
    const habitatBuild = screen.getByRole('button', { name: 'Build Field Habitat' }) as HTMLButtonElement
    expect(habitatBuild.disabled).toBe(true)
    expect(onBuild).not.toHaveBeenCalled()
  })

  it('enables the habitat build once crew and materials are ready and calls onBuild', () => {
    const s = newState()
    s.crew.kael = 0
    s.inventory.alloy = 3
    s.inventory.circuit = 1
    const onBuild = vi.fn()
    render(<ColonyPlansPanel state={s} onClose={() => undefined} onBuild={onBuild} onUpgrade={() => undefined} />)

    const habitatBuild = screen.getByRole('button', { name: 'Build Field Habitat' }) as HTMLButtonElement
    expect(habitatBuild.disabled).toBe(false)
    fireEvent.click(habitatBuild)
    expect(onBuild).toHaveBeenCalledWith('habitat')
  })

  it('routes built facilities to onUpgrade', () => {
    const s = newState()
    s.crew.kael = 0
    s.structures.push('habitat') // tier I is implicit; upgrades only stores II/III
    s.story = 'triangulate'
    s.inventory.alloy = 20
    s.inventory.circuit = 20
    const onUpgrade = vi.fn()
    render(<ColonyPlansPanel state={s} onClose={() => undefined} onBuild={() => undefined} onUpgrade={onUpgrade} />)

    const upgrade = screen.getByRole('button', { name: /Upgrade to Tier II/ }) as HTMLButtonElement
    expect(upgrade.disabled).toBe(false)
    fireEvent.click(upgrade)
    expect(onUpgrade).toHaveBeenCalledWith('habitat')
  })

  it('renders decoration progress and closes via Escape', () => {
    const s = newState()
    s.decorations = ['waylights', 'signalBanner']
    const onClose = vi.fn()
    render(<ColonyPlansPanel state={s} onClose={onClose} onBuild={() => undefined} onUpgrade={() => undefined} />)

    expect(screen.getByText('2/8 placed')).toBeTruthy()
    const progress = screen.getByRole('progressbar', { name: /decorations placed/i })
    expect(progress.getAttribute('aria-valuenow')).toBe('2')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('CrewPanel', () => {
  it('renders the four crew with away state and locked training', () => {
    render(<CrewPanel state={newState()} onClose={() => undefined} onTrain={() => undefined} />)
    expect(screen.getByRole('dialog', { name: /crew & skills/i })).toBeTruthy()
    expect(screen.getAllByText('Not recruited')).toHaveLength(4)
    expect(screen.getByText('Kael Vance')).toBeTruthy()
    expect(screen.getByText('Nova 7')).toBeTruthy()
  })

  it('calls onTrain with crew and skill for an available skill', () => {
    const s = newState()
    s.crew.kael = 120 // level 3 → 1 SP, Reclamation available
    const onTrain = vi.fn()
    render(<CrewPanel state={s} onClose={() => undefined} onTrain={onTrain} />)

    const learn = screen.getByRole('button', { name: /Reclamation/ }) as HTMLButtonElement
    expect(learn.disabled).toBe(false)
    fireEvent.click(learn)
    expect(onTrain).toHaveBeenCalledWith('kael', 'reclamation')
  })
})

describe('FieldPackPanel', () => {
  it('renders all six item slots with counts and disables food without supplies', () => {
    render(<FieldPackPanel state={newState()} onClose={() => undefined} onEat={() => undefined} onShareMeal={() => undefined} />)
    expect(screen.getByRole('dialog', { name: /field pack/i })).toBeTruthy()
    expect(screen.getByText('Alloy')).toBeTruthy()
    expect(screen.getByText('Circuits')).toBeTruthy()
    const eat = screen.getByRole('button', { name: 'Eat Lumenleaf' }) as HTMLButtonElement
    const meal = screen.getByRole('button', { name: 'Share meal' }) as HTMLButtonElement
    expect(eat.disabled).toBe(true)
    expect(meal.disabled).toBe(true)
  })

  it('calls onEat and onShareMeal when enabled', () => {
    const s = newState()
    s.inventory.crop = 2
    s.inventory.emberRoot = 1
    s.energy = 6
    const onEat = vi.fn()
    const onShareMeal = vi.fn()
    render(<FieldPackPanel state={s} onClose={() => undefined} onEat={onEat} onShareMeal={onShareMeal} />)

    const eat = screen.getByRole('button', { name: 'Eat Lumenleaf' }) as HTMLButtonElement
    const meal = screen.getByRole('button', { name: 'Share meal' }) as HTMLButtonElement
    expect(eat.disabled).toBe(false)
    expect(meal.disabled).toBe(false)

    fireEvent.click(eat)
    fireEvent.click(meal)
    expect(onEat).toHaveBeenCalledOnce()
    expect(onShareMeal).toHaveBeenCalledOnce()
  })

  it('exposes the eat blocker reason', () => {
    const s = newState()
    s.inventory.crop = 3 // energy full in fresh state
    render(<FieldPackPanel state={s} onClose={() => undefined} onEat={() => undefined} onShareMeal={() => undefined} />)
    expect(screen.getByText(/Energy is already full/i)).toBeTruthy()
  })
})
