// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { newState } from '../../systems/state'
import { JournalModal } from './JournalModal'
import { CasebookPanel } from './CasebookPanel'

afterEach(() => cleanup())

describe('JournalModal', () => {
  it('renders the archive dialog with tabs, counts and the opening entry', () => {
    const onClose = vi.fn()
    render(<JournalModal state={newState()} onClose={onClose} />)

    const dialog = screen.getByRole('dialog', { name: /warden/i })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByRole('heading', { name: /warden’s archive/i })).toBeTruthy()
    expect(screen.getByText('Warden’s journal')).toBeTruthy()

    // All filter shows the live total count and is pressed.
    const allFilter = screen.getByRole('button', { name: /^All, 2 entries/ })
    expect(allFilter.getAttribute('aria-pressed')).toBe('true')
    expect(allFilter.textContent).toContain('2')

    // Every kind filter is present, labelled with its count, and not pressed.
    for (const name of ['Journal', 'Chapters', 'Sectors', 'Sites', 'Colony', 'Clues']) {
      const filter = screen.getByRole('button', {
        name: accessibleName => accessibleName.startsWith(`${name},`),
      })
      expect(filter.getAttribute('aria-pressed')).toBe('false')
    }
  })

  it('filters entries when a kind filter is selected and restores on All', () => {
    render(<JournalModal state={newState()} onClose={() => undefined} />)

    fireEvent.click(screen.getByRole('button', { name: /^Chapters, 0 entries/ }))
    expect(screen.getByText(/No entries in this archive section yet/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /^All, 2 entries/ }))
    expect(screen.getByText('Warden’s journal')).toBeTruthy()
  })

  it('searches entries and clears the query', () => {
    render(<JournalModal state={newState()} onClose={() => undefined} />)
    const input = screen.getByLabelText('Search journal entries') as HTMLInputElement

    fireEvent.change(input, { target: { value: 'zzz-no-match' } })
    expect(screen.getByText(/No entries match your search/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(input.value).toBe('')
    expect(screen.getByText('Warden’s journal')).toBeTruthy()
  })

  it('paginates with page controls and range label', () => {
    const s = newState()
    s.story = 'triangulate' // opening + chapter + sector = 3
    render(<JournalModal state={s} onClose={() => undefined} pageSize={2} />)

    expect(screen.getByText(/Entries 1–2 \/ 3/)).toBeTruthy()
    expect(screen.getByText('Chapter 01 · A Light in the Dust')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Next page/i }))
    expect(screen.getByText(/Entries 3–3 \/ 3/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Previous page/i }))
    expect(screen.getByText(/Entries 1–2 \/ 3/)).toBeTruthy()
  })

  it('closes via the close button and Escape', () => {
    const onClose = vi.fn()
    render(<JournalModal state={newState()} onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: /Close journal/i }))
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('switches to the casebook view in place and back', () => {
    render(<JournalModal state={newState()} onClose={() => undefined} />)

    fireEvent.click(screen.getByRole('button', { name: /Casebook/i }))
    expect(screen.getByRole('heading', { name: /Scanner casebook/i })).toBeTruthy()
    expect(screen.getByText(/No scanner signs indexed yet/i)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Back to archive/i }))
    expect(screen.getByRole('heading', { name: /warden’s archive/i })).toBeTruthy()
  })
})

describe('CasebookPanel', () => {
  it('renders structured cache signs with status badges', () => {
    const s = newState()
    s.structures.push('relay', 'greenhouse')
    s.scannedDay = s.day
    s.sites.signalhive = 'charted'

    render(<CasebookPanel state={s} onClose={() => undefined} />)
    expect(screen.getByRole('dialog', { name: /casebook/i })).toBeTruthy()
    expect(screen.getByText('Glassline Signal Hive')).toBeTruthy()
    expect(screen.getByText('Closed')).toBeTruthy()
    // The machine suffix is not rendered inside the clue paragraph.
    expect(screen.queryByText(/Current sign: closed/)).toBeNull()
  })

  it('calls onClose from its close button', () => {
    const onClose = vi.fn()
    render(<CasebookPanel state={newState()} onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: /Close casebook/i }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
