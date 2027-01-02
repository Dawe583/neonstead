import { describe, expect, it } from 'vitest'
import {
  HUD_MIN_TARGET_PX,
  HUD_RAIL_TOP_OFFSET_PX,
  clearsMinimapRail,
  hudA11yAudit,
  hudLayoutBudget,
  hudMarginFor,
} from './hudLayout'

describe('hudLayoutBudget', () => {
  it('keeps the 1280px right column inside ~385px and clear of the minimap rail', () => {
    const budget = hudLayoutBudget(1280)
    expect(budget.hudMargin).toBeCloseTo(20.48, 2)
    expect(budget.rightColumnMax).toBeGreaterThan(370)
    expect(budget.rightColumnMax).toBeLessThan(400)
    expect(budget.resourceRowMax).toBe(budget.rightColumnMax)
    expect(budget.compact).toBe(false)
    expect(budget.estimatedStackHeight).toBe(88)
    expect(budget.clearsMinimapRail).toBe(true)
    expect(budget.minTargetPx).toBe(HUD_MIN_TARGET_PX)
  })

  it('adapts to tablet and phone widths while keeping the stack above the rail', () => {
    const tablet = hudLayoutBudget(900)
    expect(tablet.compact).toBe(false) // center objective hidden below 1080px
    expect(tablet.rightColumnMax).toBeGreaterThan(600)
    expect(tablet.clearsMinimapRail).toBe(true)
    const phone = hudLayoutBudget(390)
    expect(phone.hudMargin).toBe(10)
    expect(phone.rightColumnMax).toBeGreaterThan(190)
    expect(phone.compact).toBe(true)
    expect(phone.clearsMinimapRail).toBe(true)
  })

  it('scales right-column budget with viewport width and chip count', () => {
    expect(hudLayoutBudget(1920).rightColumnMax).toBeGreaterThan(hudLayoutBudget(1280).rightColumnMax)
    expect(hudLayoutBudget(1280, { chipCount: 6 }).compact).toBe(true)
    expect(hudMarginFor(0)).toBe(10)
    expect(hudMarginFor(-1)).toBe(10)
  })

  it('reports rail collision when the stack is too tall', () => {
    expect(clearsMinimapRail(88)).toBe(true)
    expect(clearsMinimapRail(HUD_RAIL_TOP_OFFSET_PX + 1)).toBe(false)
    expect(clearsMinimapRail(Number.NaN)).toBe(false)
  })
})

describe('hudA11yAudit', () => {
  it('flags interactive controls without accessible names or 44px targets', () => {
    const issues = hudA11yAudit([
      { name: 'Open menu', interactive: true, targetPx: 44 },
      { name: null, interactive: true, targetPx: 44 },
      { name: 'Close', interactive: true, targetPx: 34 },
      { name: null, interactive: false },
    ])
    expect(issues).toEqual([
      { name: 'control #2', reason: 'missing-name' },
      { name: 'Close', reason: 'small-target' },
    ])
  })

  it('passes when all controls are named and >= 44px', () => {
    expect(hudA11yAudit([
      { name: 'Toggle photo mode', interactive: true, targetPx: 44 },
      { name: 'Energy meter', interactive: false, targetPx: 7 },
    ])).toEqual([])
  })
})
