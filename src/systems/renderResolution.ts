export function nextRenderResolutionCap(currentCap: number, fps: number, lowMs: number, sampleMs: number) {
  if (currentCap <= 1) return { cap: 1, lowMs: 0 }
  if (fps >= 55) return { cap: currentCap, lowMs: 0 }
  const nextLowMs = lowMs + sampleMs
  if (nextLowMs >= 3000) return { cap: 1, lowMs: 0 }
  return { cap: currentCap, lowMs: nextLowMs }
}
