// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { SaveSlotsPanel } from './SaveSlotsPanel'
import {
  exportPortableState,
  loadSlot,
  newState,
  save,
  slotKey,
} from '../../../systems/state'

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function renderPanel(props: Partial<Parameters<typeof SaveSlotsPanel>[0]> = {}) {
  const onClose = vi.fn()
  const onLoadState = vi.fn()
  const onChanged = vi.fn()
  const utils = render(
    <SaveSlotsPanel
      state={newState()}
      onClose={onClose}
      onLoadState={onLoadState}
      onChanged={onChanged}
      {...props}
    />,
  )
  return { ...utils, onClose, onLoadState, onChanged }
}

describe('SaveSlotsPanel rendering', () => {
  it('shows an empty autosave and three empty slots', () => {
    renderPanel()
    expect(screen.getByRole('heading', { name: 'Save slots' })).toBeTruthy()
    expect(screen.getByText('No autosave yet')).toBeTruthy()
    expect(screen.getAllByText('Empty slot')).toHaveLength(3)
    // Three per-slot Save buttons (autosave has Load only).
    expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(3)
  })

  it('disables Save when no live state is provided (title screen)', () => {
    renderPanel({ state: null })
    for (const button of screen.getAllByRole('button', { name: 'Save' })) {
      expect((button as HTMLButtonElement).disabled).toBe(true)
    }
  })

  it('shows autosave metadata when an autosave exists', () => {
    save({ ...newState(), day: 6 })
    renderPanel()
    const autoCard = document.querySelector('.n3d-s-slot--auto') as HTMLElement
    expect(within(autoCard).getByText(/Day 06/)).toBeTruthy()
    expect((within(autoCard).getByRole('button', { name: 'Load' }) as HTMLButtonElement).disabled).toBe(false)
  })
})

describe('Save / overwrite / delete', () => {
  it('saves to an empty slot without a confirm and reports success', async () => {
    const { onChanged } = renderPanel()
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])
    await waitFor(() => expect(screen.getByText(/Expedition archived in slot 1/i)).toBeTruthy())
    expect(screen.getByText('Day 01 · Chapter 01')).toBeTruthy()
    expect(loadSlot(1)?.day).toBe(1)
    expect(onChanged).toHaveBeenCalled()
  })

  it('asks before overwriting an occupied slot', async () => {
    renderPanel()
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])
    await waitFor(() => expect(loadSlot(1)).not.toBeNull())

    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])
    const confirm = await screen.findByRole('heading', { name: /Overwrite Slot 01/ })
    expect(confirm).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Overwrite & save' }))
    await waitFor(() => expect(screen.getByText(/Expedition archived in slot 1/i)).toBeTruthy())
  })

  it('deletes a slot (and its backup) after confirmation', async () => {
    renderPanel()
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])
    await waitFor(() => expect(loadSlot(1)).not.toBeNull())
    // Create a rotation backup by saving a second time.
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])
    fireEvent.click(await screen.findByRole('button', { name: 'Overwrite & save' }))
    await waitFor(() => expect(localStorage.getItem(`${slotKey(1)}.backup`)).not.toBeNull())

    fireEvent.click(screen.getByRole('button', { name: 'Delete slot 1' }))
    expect(await screen.findByRole('heading', { name: /Delete Slot 01/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Delete slot' }))

    await waitFor(() => expect(screen.getByText(/Slot 1 deleted/i)).toBeTruthy())
    expect(localStorage.getItem(slotKey(1))).toBeNull()
    expect(localStorage.getItem(`${slotKey(1)}.backup`)).toBeNull()
    expect(screen.getAllByText('Empty slot')).toHaveLength(3)
  })
})

describe('Load', () => {
  it('loads a slot through onLoadState and closes', async () => {
    const { onLoadState, onClose } = renderPanel()
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])
    await waitFor(() => expect(screen.getByText('Day 01 · Chapter 01')).toBeTruthy())

    const title = screen.getByText('Day 01 · Chapter 01')
    const row = title.closest('.n3d-s-slot') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'Load' }))

    expect(onLoadState).toHaveBeenCalledOnce()
    const [loaded, source] = onLoadState.mock.calls[0]
    expect(loaded.day).toBe(1)
    expect(source).toEqual({ kind: 'slot', slot: 1 })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('loads the autosave with an autosave source', async () => {
    save({ ...newState(), day: 2 })
    const { onLoadState, onClose } = renderPanel()
    const autoCard = document.querySelector('.n3d-s-slot--auto') as HTMLElement
    fireEvent.click(within(autoCard).getByRole('button', { name: 'Load' }))
    expect(onLoadState).toHaveBeenCalledOnce()
    const [loaded, source] = onLoadState.mock.calls[0]
    expect(loaded.day).toBe(2)
    expect(source).toEqual({ kind: 'autosave' })
    expect(onClose).toHaveBeenCalledOnce()
  })
})

describe('Export / import files', () => {
  it('exports an occupied slot as a portable download', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock')
    const revokeObjectURL = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: revokeObjectURL })
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    renderPanel({ appVersion: '9.9.9' })
    fireEvent.click(screen.getAllByRole('button', { name: 'Save' })[0])
    await waitFor(() => expect(loadSlot(1)).not.toBeNull())

    const title = screen.getByText('Day 01 · Chapter 01')
    const row = title.closest('.n3d-s-slot') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'Export' }))

    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(clickSpy).toHaveBeenCalledOnce()
    await waitFor(() =>
      expect(screen.getByText(/Slot 1 exported as neonstead-expedition-v9\.9\.9-slot-1\.json/)).toBeTruthy(),
    )
  })

  it('imports a valid portable JSON into an empty slot', async () => {
    const json = exportPortableState({ ...newState(), day: 5 })
    const { container } = renderPanel()

    fireEvent.click(screen.getAllByRole('button', { name: 'Import' })[0])
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File([json], 'neonstead-expedition.json', { type: 'application/json' })
    Object.defineProperty(input, 'files', { configurable: true, value: [file] })
    fireEvent.change(input)

    await waitFor(() => expect(screen.getByText(/Imported into slot 1/i)).toBeTruthy())
    expect(loadSlot(1)?.day).toBe(5)
  })

  it('rejects an invalid file with the mapped error', async () => {
    const { container } = renderPanel()
    fireEvent.click(screen.getAllByRole('button', { name: 'Import' })[0])
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['{not json'], 'bad.json', { type: 'application/json' })
    Object.defineProperty(input, 'files', { configurable: true, value: [file] })
    fireEvent.change(input)
    await waitFor(() => expect(screen.getByText(/not valid JSON/i)).toBeTruthy())
    expect(loadSlot(1)).toBeNull()
  })
})
