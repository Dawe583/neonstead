import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextRenderResolutionCap, watchRenderSize } from './renderResolution'

describe('nextRenderResolutionCap', () => {
  it('keeps the cap while frame production is healthy', () => {
    expect(nextRenderResolutionCap(1.25, 58, 1200, 1000)).toEqual({ cap: 1.25, lowMs: 0 })
  })

  it('requires sustained low frame production before lowering resolution', () => {
    expect(nextRenderResolutionCap(1.25, 50, 1000, 1000)).toEqual({ cap: 1.25, lowMs: 2000 })
  })

  it('drops to the minimum cap after sustained low frame production', () => {
    expect(nextRenderResolutionCap(1.25, 50, 2000, 1000)).toEqual({ cap: 1, lowMs: 0 })
  })

  it('never raises the cap again during a session', () => {
    expect(nextRenderResolutionCap(1, 60, 0, 1000)).toEqual({ cap: 1, lowMs: 0 })
  })
})

describe('watchRenderSize', () => {
  afterEach(() => vi.unstubAllGlobals())

  function display(initialCap = 1.25) {
    let cap = initialCap
    const screen = Object.assign(new EventTarget(), {
      innerWidth: 960, innerHeight: 540, devicePixelRatio: 2,
    })
    vi.stubGlobal('window', screen)
    const canvas = { width: 0, height: 0, style: {} } as HTMLCanvasElement
    const resize = vi.fn((width: number, height: number) => {
      // Phaser measures CSS bounds synchronously in resize().
      expect([canvas.style.width, canvas.style.height]).toEqual([`${screen.innerWidth}px`, `${screen.innerHeight}px`])
      Object.assign(canvas, { width, height })
    })
    const fit = watchRenderSize(canvas, () => cap, resize)
    return {
      resize,
      move(dpr: number) {
        screen.devicePixelRatio = dpr
        return fit()
      },
      viewport(width: number, height: number) {
        Object.assign(screen, { innerWidth: width, innerHeight: height })
        screen.dispatchEvent(new Event('resize'))
      },
      quality(next: number) { cap = next; fit() },
    }
  }

  it('tracks repeated DPI-only changes without resetting a correctly sized buffer', () => {
    const { move, resize, viewport } = display()
    expect([move(1.5), move(1), move(1.125), move(2)]).toEqual([1.25, 1, 1.125, 1.25])
    viewport(960, 540) // duplicate resize after a monitor switch
    expect(resize.mock.calls).toEqual([[1200, 675], [960, 540], [1080, 608], [1200, 675]])
  })

  it('keeps Fast pinned and respects a live quality change without missing later switches', () => {
    const { move, resize, quality } = display(1)
    move(1)
    move(2)
    quality(1.25)
    move(1)
    quality(1)
    move(2)
    expect(resize.mock.calls).toEqual([[960, 540], [1200, 675], [960, 540]])
  })

  it('uses the 1× floor when device scale is unavailable or below one', () => {
    const { move, resize } = display()
    expect([move(0), move(NaN), move(.8)]).toEqual([1, 1, 1])
    expect(resize.mock.calls).toEqual([[1200, 675], [960, 540]])
  })

  it('does not re-read the viewport on steady frames', () => {
    const { move, resize } = display()
    Object.defineProperty(window, 'innerWidth', { get() { throw new Error('unexpected layout read') } })
    for (let frame = 0; frame < 60; frame++) move(2)
    expect(resize).toHaveBeenCalledTimes(1)
  })

  it('does not query the display while Fast is active', () => {
    const fast = display(1)
    Object.defineProperty(window, 'devicePixelRatio', { get() { throw new Error('unexpected DPI read') } })
    fast.quality(1)
    expect(fast.resize).toHaveBeenCalledTimes(1)
  })

  it('refreshes CSS mapping for a simultaneous viewport and DPI change with the same backing size', () => {
    const { viewport, resize } = display()
    Object.assign(window, { devicePixelRatio: 1 })
    viewport(1200, 675)
    viewport(0, 0)
    viewport(540, 960)
    expect(resize.mock.calls).toEqual([[1200, 675], [1200, 675], [540, 960]])
  })
})
