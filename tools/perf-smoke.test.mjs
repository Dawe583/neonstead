import { expect, it } from 'vitest'
import { evaluateBudget, measureHudRepaints } from './perf-smoke.mjs'

// Simulate the HUD's 16 ms reveal at 60 Hz. A bad per-glyph paint stops as
// soon as typing finishes, so an idle-only measurement would miss it.
function fixture(paintEvery = 0) {
  const right = { isDown: false }
  const ui = {
    paint() {},
    message(text) {
      this.fieldMessage = { text }
      this.messageTextBox = { text }
      this.messageText = { text: '░', visible: true }
      this.revealCount = 0
      this.paint()
    },
  }
  let elapsed = 0
  const wait = async ms => {
    if (!ui.fieldMessage) return
    const { text } = ui.fieldMessage
    if (right.isDown) {
      expect(ui.revealCount).toBe(text.length)
      ui.paint()
      return
    }
    for (let i = 1; i <= Math.round(ms * 60 / 1000); i++) {
      const shown = Math.min(text.length, Math.floor((elapsed + i * 1000 / 60) / 16))
      if (shown === ui.revealCount) continue
      ui.revealCount = shown
      ui.messageText.text = text.slice(0, shown)
      if (paintEvery && shown % paintEvery === 0) ui.paint()
    }
    elapsed += ms
  }
  return { ns: { ui, scene: { keys: { right } } }, wait }
}

it.each([1, 2])('detects a full HUD paint every %i glyphs before the message settles', async every => {
  const { ns, wait } = fixture(every)
  const metrics = await measureHudRepaints(ns, wait)
  expect(evaluateBudget({ frames: 90, flushes: 360, visibleObjects: 180, ...metrics }))
    .toEqual([expect.stringContaining('typewriter repaints')])
  expect(metrics.walkingRepaints).toBe(1)
})

it('excludes the one-time message layout and separates walking paints', async () => {
  const { ns, wait } = fixture()
  const originalPaint = ns.ui.paint
  expect(await measureHudRepaints(ns, wait)).toEqual({ typewriterRepaints: 0, walkingRepaints: 1 })
  expect(ns.ui.paint).toBe(originalPaint)
  expect(ns.scene.keys.right.isDown).toBe(false)
})

it('rejects a stalled reveal rather than passing on an idle HUD', async () => {
  const { ns } = fixture()
  const originalPaint = ns.ui.paint
  await expect(measureHudRepaints(ns, async () => {})).rejects.toThrow('visible text reveal')
  expect(ns.ui.paint).toBe(originalPaint)
})
