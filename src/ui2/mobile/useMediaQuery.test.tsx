// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import {
  MOBILE_QUERY,
  getMediaMatch,
  useMediaQuery,
  useMobileLayout,
} from './index'

type Listener = (event: { matches: boolean }) => void

interface FakeMql {
  matches: boolean
  media: string
  listeners: Set<Listener>
  addEventListener: (type: string, fn: Listener) => void
  removeEventListener: (type: string, fn: Listener) => void
  addListener: (fn: Listener) => void
  removeListener: (fn: Listener) => void
  emit: (matches: boolean) => void
}

const original = window.matchMedia
const lists = new Map<string, FakeMql>()

function mql(media: string, matches = false): FakeMql {
  const entry: FakeMql = {
    matches,
    media,
    listeners: new Set(),
    addEventListener: (_type, fn) => entry.listeners.add(fn),
    removeEventListener: (_type, fn) => entry.listeners.delete(fn),
    addListener: fn => entry.listeners.add(fn),
    removeListener: fn => entry.listeners.delete(fn),
    emit(value: boolean) {
      entry.matches = value
      for (const fn of entry.listeners) fn({ matches: value })
    },
  }
  lists.set(media, entry)
  return entry
}

function installMatchMedia(initial: Record<string, boolean> = {}) {
  lists.clear()
  for (const [media, matches] of Object.entries(initial)) mql(media, matches)
  window.matchMedia = vi.fn((query: string) =>
    lists.get(query) ?? mql(query, false),
  ) as unknown as typeof window.matchMedia
}

afterEach(() => {
  cleanup()
  window.matchMedia = original
  lists.clear()
})

function Probe({ query }: { query: string }) {
  const match = useMediaQuery(query)
  return <span data-testid="match">{match ? 'yes' : 'no'}</span>
}

describe('getMediaMatch / useMediaQuery', () => {
  it('reports the initial match and reacts to media changes', () => {
    installMatchMedia({ '(max-width: 900px)': true })
    expect(getMediaMatch(MOBILE_QUERY.compact)).toBe(true)
    render(<Probe query={MOBILE_QUERY.compact} />)
    expect(screen.getByTestId('match').textContent).toBe('yes')

    act(() => lists.get(MOBILE_QUERY.compact)!.emit(false))
    expect(screen.getByTestId('match').textContent).toBe('no')
  })

  it('falls back safely when matchMedia is missing or throws', () => {
    window.matchMedia = undefined as unknown as typeof window.matchMedia
    expect(getMediaMatch(MOBILE_QUERY.phone, true)).toBe(true)
    render(<Probe query={MOBILE_QUERY.phone} />)
    expect(screen.getByTestId('match').textContent).toBe('no')

    window.matchMedia = vi.fn(() => {
      throw new Error('blocked')
    }) as unknown as typeof window.matchMedia
    expect(getMediaMatch(MOBILE_QUERY.phone)).toBe(false)
  })

  it('unsubscribes on unmount and query change', () => {
    installMatchMedia()
    const { rerender, unmount } = render(<Probe query={MOBILE_QUERY.phone} />)
    const phoneList = lists.get(MOBILE_QUERY.phone)!
    expect(phoneList.listeners.size).toBe(1)
    rerender(<Probe query={MOBILE_QUERY.compact} />)
    expect(phoneList.listeners.size).toBe(0)
    expect(lists.get(MOBILE_QUERY.compact)!.listeners.size).toBe(1)
    unmount()
    expect(lists.get(MOBILE_QUERY.compact)!.listeners.size).toBe(0)
  })

  it('combines responsive, motion and pointer flags in useMobileLayout', () => {
    installMatchMedia({
      [MOBILE_QUERY.compact]: true,
      [MOBILE_QUERY.phone]: true,
      [MOBILE_QUERY.reducedMotion]: true,
      [MOBILE_QUERY.coarsePointer]: true,
    })
    function LayoutProbe() {
      const flags = useMobileLayout()
      return <span data-testid="flags">{JSON.stringify(flags)}</span>
    }
    render(<LayoutProbe />)
    expect(JSON.parse(screen.getByTestId('flags').textContent!)).toEqual({
      compact: true,
      phone: true,
      reducedMotion: true,
      coarsePointer: true,
    })
  })
})
