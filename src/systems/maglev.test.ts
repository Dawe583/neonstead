import { describe, expect, it } from 'vitest'
import { CAPSULE_PERIOD, capsulePose } from './maglev'
import { TILE } from './state'

const center = (tx: number, ty: number) => [tx * TILE + TILE / 2, ty * TILE + TILE / 2]

describe('maglev capsule', () => {
  it('starts docked at the eastreach halt', () => {
    const pose = capsulePose(0)
    const [x, y] = center(100, 31)
    expect(pose.moving).toBe(false)
    expect(pose.x).toBeCloseTo(x)
    expect(pose.y).toBeCloseTo(y)
  })

  it('glides along the line and reaches the terminus', () => {
    // the line is (34-4)+(31-26)+7 = 35 tiles ≈ 560px, ~13.3s of travel after 6s dwell
    let sawMoving = false
    for (let t = 6; t < CAPSULE_PERIOD / 2; t += 0.1) {
      if (capsulePose(t).moving) sawMoving = true
    }
    expect(sawMoving).toBe(true)
    const docked = capsulePose(CAPSULE_PERIOD / 2 + 1)
    const [x, y] = center(4, 26)
    expect(docked.moving).toBe(false)
    expect(docked.x).toBeCloseTo(x)
    expect(docked.y).toBeCloseTo(y)
  })

  it('follows the rail path without cutting corners', () => {
    for (let t = 0; t < CAPSULE_PERIOD; t += 0.25) {
      const pose = capsulePose(t)
      if (!pose.moving) continue
      // every moving pose must sit on one of the rail corridors in tile space
      const tx = pose.x / TILE
      const ty = pose.y / TILE
      const onLine =
        (Math.abs(ty - 26.5) < 0.01 && tx >= 4.4 && tx <= 7.6) ||
        (Math.abs(tx - 7.5) < 0.01 && ty >= 26.4 && ty <= 31.6) ||
        (Math.abs(ty - 31.5) < 0.01 && tx >= 7.4 && tx <= 100.6)
      expect(onLine).toBe(true)
    }
  })

  it('returns to the colony after a full period', () => {
    const pose = capsulePose(CAPSULE_PERIOD - 0.01)
    expect(pose.moving).toBe(true)
    const docked = capsulePose(CAPSULE_PERIOD + 0.01)
    expect(docked.moving).toBe(false)
  })

  it('pauses at the siding platform in both directions when the stop is live', () => {
    const [sx, sy] = center(69, 31)
    let dweltOutbound = false
    let dweltInbound = false
    let sawMoving = false
    for (let t = 0; t < 200; t += 0.05) {
      const pose = capsulePose(t, true)
      if (pose.moving) sawMoving = true
      if (pose.moving) continue
      if (Math.abs(pose.x - sx) < 1 && Math.abs(pose.y - sy) < 1) {
        if (t < 40) dweltOutbound = true
        else dweltInbound = true
      }
    }
    expect(sawMoving).toBe(true)
    expect(dweltOutbound).toBe(true)
    expect(dweltInbound).toBe(true)
  })

  it('never dwells at the siding while the platform is dead', () => {
    const [sx, sy] = center(69, 31)
    for (let t = 0; t < CAPSULE_PERIOD; t += 0.1) {
      const pose = capsulePose(t)
      if (pose.moving) continue
      expect(Math.abs(pose.x - sx) < 1 && Math.abs(pose.y - sy) < 1).toBe(false)
    }
  })

  it('is deterministic', () => {
    expect(capsulePose(123.456)).toEqual(capsulePose(123.456))
    expect(capsulePose(123.456)).toEqual(capsulePose(123.456 + CAPSULE_PERIOD))
  })
})
