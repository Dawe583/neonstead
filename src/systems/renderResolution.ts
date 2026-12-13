export function nextRenderResolutionCap(currentCap: number, fps: number, lowMs: number, sampleMs: number) {
  if (currentCap <= 1) return { cap: 1, lowMs: 0 }
  if (fps >= 55) return { cap: currentCap, lowMs: 0 }
  const nextLowMs = lowMs + sampleMs
  if (nextLowMs >= 3000) return { cap: 1, lowMs: 0 }
  return { cap: currentCap, lowMs: nextLowMs }
}

// DPR can change without a resize or a timely resolution media event.
// Check the effective ratio in the existing frame callback. No layout reads
// or backing-store writes on steady frames; Fast never needs a DPR lookup.
export function watchRenderSize(canvas: HTMLCanvasElement, cap: () => number, resize: (w: number, h: number) => void) {
  let lastRatio = 0
  function fit(viewportChanged = false) {
    const limit = cap()
    const ratio = limit <= 1 ? 1 : Math.min(limit, Math.max(1, window.devicePixelRatio || 1))
    if (ratio === lastRatio && !viewportChanged) return ratio
    const { innerWidth: width, innerHeight: height } = window
    if (!width || !height) return ratio
    lastRatio = ratio
    const w = Math.round(width * ratio)
    const h = Math.round(height * ratio)
    // Phaser resets even an unchanged backing store. Still refresh pointer
    // coordinates when only the CSS bounds change.
    if (canvas.width !== w || canvas.height !== h ||
        canvas.style.width !== `${width}px` || canvas.style.height !== `${height}px`) {
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      resize(w, h)
    }
    return ratio
  }
  window.addEventListener('resize', () => fit(true))
  fit()
  return fit
}
