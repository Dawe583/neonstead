// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { CHAPTERS } from '../../data/story'
import { newState } from '../../systems/state'
import { EndingHost } from './EndingHost'

afterEach(cleanup)

describe('EndingHost', () => {
  it('renders chapter 1 real narrative through EndingCard and calls onContinue', () => {
    const onContinue = vi.fn()
    render(<EndingHost chapter={1} onContinue={onContinue} />)
    const dialog = screen.getByRole('dialog', { name: /Chapter 01 complete/i })
    expect(within(dialog).getByText(CHAPTERS[1].title)).toBeTruthy()
    expect(within(dialog).getByText(CHAPTERS[1].ending)).toBeTruthy()
    expect(within(dialog).getByText(CHAPTERS[1].unlocked)).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: new RegExp(CHAPTERS[1].next, 'i') })).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: new RegExp(CHAPTERS[1].next, 'i') }))
    expect(onContinue).toHaveBeenCalledTimes(1)
  })

  it('resolves chapter from storyStep or live State', () => {
    const { rerender } = render(<EndingHost storyStep="arkOpen" onContinue={() => {}} />)
    expect(screen.getByText(CHAPTERS[5].title)).toBeTruthy()
    expect(screen.getByRole('dialog', { name: /Chapter 05 complete/i })).toBeTruthy()

    const s = newState()
    s.story = 'shelter'
    rerender(<EndingHost state={s} onContinue={() => {}} />)
    expect(screen.getByText(CHAPTERS[2].title)).toBeTruthy()
    expect(screen.getByRole('dialog', { name: /Chapter 02 complete/i })).toBeTruthy()
  })

  it('supports optional copy overrides', () => {
    render(<EndingHost chapter={3} overrides={{ nextLabel: 'Return to camp' }} onContinue={() => {}} />)
    expect(screen.getByText(CHAPTERS[3].ending)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Return to camp/i })).toBeTruthy()
  })
})
