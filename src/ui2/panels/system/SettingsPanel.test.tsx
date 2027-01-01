// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { SettingsPanel } from './SettingsPanel'
import { defaultBindings } from '../../../systems/input'
import { loadSettings } from '../../../systems/settings'

// The settings module caches the parsed record; a synthetic storage event
// forces its cache to drop so each test starts from cleared localStorage.
function resetSettingsCache() {
  window.dispatchEvent(new StorageEvent('storage', { key: 'neonstead.settings.v1' }))
}

beforeEach(() => {
  localStorage.clear()
  resetSettingsCache()
})

afterEach(() => cleanup())

describe('SettingsPanel persistence', () => {
  it('renders volume sliders at stored values and persists master changes through store + audio bridge', () => {
    const audio = { setMaster: vi.fn(), setMusic: vi.fn(), setSfx: vi.fn() }
    render(<SettingsPanel onClose={vi.fn()} audio={audio} />)

    const master = screen.getByLabelText('Master volume') as HTMLInputElement
    expect(Number(master.value)).toBeCloseTo(0.8)

    fireEvent.input(master, { target: { value: '0.4' } })
    expect(audio.setMaster).toHaveBeenCalledWith(0.4)
    expect(loadSettings().volume).toBe(40)

    const music = screen.getByLabelText('Music mix') as HTMLInputElement
    fireEvent.input(music, { target: { value: '0.5' } })
    expect(audio.setMusic).toHaveBeenCalledWith(0.5)
    expect(loadSettings().musicVolume).toBe(50)

    const sfx = screen.getByLabelText('Effects mix') as HTMLInputElement
    fireEvent.input(sfx, { target: { value: '0.6' } })
    expect(audio.setSfx).toHaveBeenCalledWith(0.6)
    expect(loadSettings().effectsVolume).toBe(60)
  })

  it('mutes via master 0 and restores the previous level', () => {
    const audio = { setMaster: vi.fn(), setMusic: vi.fn(), setSfx: vi.fn() }
    render(<SettingsPanel onClose={vi.fn()} audio={audio} />)
    const mute = screen.getByRole('checkbox', { name: /Mute all sound/ }) as HTMLInputElement
    expect(mute.checked).toBe(false)

    fireEvent.click(mute)
    expect(loadSettings().volume).toBe(0)
    expect(audio.setMaster).toHaveBeenLastCalledWith(0)
    expect((screen.getByLabelText('Master volume') as HTMLInputElement).value).toBe('0')

    fireEvent.click(mute)
    expect(loadSettings().volume).toBe(80)
    expect(audio.setMaster).toHaveBeenLastCalledWith(0.8)
  })

  it('persists HUD scale, quality and motion choices', () => {
    render(<SettingsPanel onClose={vi.fn()} />)

    fireEvent.click(screen.getByRole('radio', { name: 'Compact' }))
    expect(loadSettings().hudScale).toBe(80)
    fireEvent.click(screen.getByRole('radio', { name: 'Large' }))
    expect(loadSettings().hudScale).toBe(120)

    const quality = screen.getByLabelText('Render quality') as HTMLSelectElement
    fireEvent.change(quality, { target: { value: 'fast' } })
    expect(loadSettings().quality).toBe('fast')

    const motion = screen.getByLabelText('Reduced motion') as HTMLSelectElement
    fireEvent.change(motion, { target: { value: 'system' } })
    expect(loadSettings().motion).toBe('auto')
    fireEvent.change(motion, { target: { value: 'on' } })
    expect(loadSettings().motion).toBe('on')
    fireEvent.change(motion, { target: { value: 'off' } })
    expect(loadSettings().motion).toBe('off')
  })

  it('captures a free key and persists the new binding', () => {
    render(<SettingsPanel onClose={vi.fn()} />)
    const interact = screen.getByRole('button', { name: /Interact/ })
    fireEvent.click(interact)
    expect(interact.textContent).toContain('Press a key')

    fireEvent.keyDown(interact, { code: 'KeyQ', key: 'q' })
    expect(loadSettings().bindings.action).toBe('Q')
    expect(screen.getByRole('status').textContent).toMatch(/Interact bound to Q/)
  })

  it('validates collisions and moves the displaced action to a free key', () => {
    render(<SettingsPanel onClose={vi.fn()} />)
    const jump = screen.getByRole('button', { name: /Jump/ })
    fireEvent.click(jump)
    fireEvent.keyDown(jump, { code: 'KeyE', key: 'e' })

    const bindings = loadSettings().bindings
    expect(bindings.jump).toBe('E')
    expect(bindings.action).not.toBe('E')
    expect(new Set(Object.values(bindings)).size).toBe(9)
    expect(screen.getByRole('status').textContent).toMatch(/Interact was using E; it moved to/)
  })

  it('cancels capture on Escape without changing bindings', () => {
    render(<SettingsPanel onClose={vi.fn()} />)
    const up = screen.getByRole('button', { name: /Move up/ })
    fireEvent.click(up)
    fireEvent.keyDown(up, { key: 'Escape' })
    expect(loadSettings().bindings.up).toBe('W')
    expect(up.textContent).toContain('W')
  })

  it('resets all bindings to defaults', () => {
    render(<SettingsPanel onClose={vi.fn()} />)
    const up = screen.getByRole('button', { name: /Move up/ })
    fireEvent.click(up)
    fireEvent.keyDown(up, { code: 'KeyQ', key: 'q' })
    expect(loadSettings().bindings.up).toBe('Q')

    fireEvent.click(screen.getByRole('button', { name: /Reset bindings to defaults/ }))
    expect(loadSettings().bindings).toEqual(defaultBindings)
  })

  it('calls onSettingsChange and closes via Done / close button', () => {
    const onChange = vi.fn()
    const onClose = vi.fn()
    render(<SettingsPanel onClose={onClose} onSettingsChange={onChange} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Compact' }))
    expect(onChange).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }))
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
