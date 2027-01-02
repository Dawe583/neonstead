import { useEffect, useState } from 'react'

/** Media queries shared by the mobile layout and touch/a11y runtime. */
export const MOBILE_QUERY = {
  compact: '(max-width: 900px)',
  phone: '(max-width: 600px)',
  reducedMotion: '(prefers-reduced-motion: reduce)',
  coarsePointer: '(pointer: coarse)',
} as const

/** SSR-safe one-shot matchMedia probe; returns `initial` when unavailable. */
export function getMediaMatch(query: string, initial = false): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return initial
  try {
    return Boolean(window.matchMedia(query)?.matches)
  } catch {
    return initial
  }
}

function subscribe(query: string, onChange: (matches: boolean) => void): (() => void) | undefined {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
  let list: MediaQueryList
  try {
    list = window.matchMedia(query)
  } catch {
    return undefined
  }
  const handler = (event: MediaQueryListEvent | { matches: boolean }) => onChange(Boolean(event.matches))
  if (typeof list.addEventListener === 'function') {
    list.addEventListener('change', handler)
    return () => list.removeEventListener('change', handler)
  }
  // Older Safari / jsdom shims.
  list.addListener(handler)
  return () => list.removeListener(handler)
}

/** Subscribe to a CSS media query with SSR and missing-matchMedia safety. */
export function useMediaQuery(query: string, initial = false): boolean {
  const [matches, setMatches] = useState(() => getMediaMatch(query, initial))
  useEffect(() => {
    setMatches(getMediaMatch(query, initial))
    return subscribe(query, setMatches)
  }, [query, initial])
  return matches
}

export interface MobileLayoutFlags {
  compact: boolean
  phone: boolean
  reducedMotion: boolean
  coarsePointer: boolean
}

/** Convenience bundle for the three responsive breakpoints + motion/pointer flags. */
export function useMobileLayout(): MobileLayoutFlags {
  return {
    compact: useMediaQuery(MOBILE_QUERY.compact),
    phone: useMediaQuery(MOBILE_QUERY.phone),
    reducedMotion: useMediaQuery(MOBILE_QUERY.reducedMotion),
    coarsePointer: useMediaQuery(MOBILE_QUERY.coarsePointer),
  }
}
