// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { GameController3D } from './GameController3D'
import { exteriorDoor } from '../systems/interiors'
import { newState } from '../systems/state'
import type { World3D } from '../render3d/World3D'

const controller = new GameController3D()
const sync = vi.fn()
controller.bindWorld({ sync, markTarget: vi.fn(), burstAtPixels: vi.fn() } as unknown as World3D)

afterEach(() => {
  controller.setUiOpen(false)
  controller.start('new')
  localStorage.clear()
  sync.mockClear()
})

it('enters an open room, pauses at the overlay and returns to the exterior door', () => {
  controller.start('new')
  const door = exteriorDoor('lantern')
  controller.state.x = door.x
  controller.state.y = door.y + 3
  controller.frame(0.04)
  expect(controller.getSnapshot().prompt?.label).toMatch(/^Enter /)
  controller.interact()
  controller.frame(0.04)
  expect(sync.mock.lastCall?.[2]?.id).toBe('lantern')
  controller.setUiOpen(true)
  controller.steer(-1, -1)
  controller.frame(0.05)
  expect(sync.mock.lastCall?.[2]?.point.y).toBe(146)
  controller.setUiOpen(false)
  controller.steer(-1, -1)
  for (let i = 0; i < 6; i++) controller.frame(0.05)
  expect(sync.mock.lastCall?.[2]).toBeUndefined()
  expect(controller.state.y).toBe(door.y + 6)
})

it('animates jumping and restores time progression when leaving preview for a slot', () => {
  controller.start('preview')
  const state = newState()
  controller.loadState(state)
  const time = state.time
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
  controller.frame(0.05)
  expect(state.time).toBeGreaterThan(time)
  expect(sync.mock.lastCall?.[0].player.airZ).toBeGreaterThan(0)
  for (let i = 0; i < 12; i++) controller.frame(0.05)
  expect(sync.mock.lastCall?.[0].player.airZ).toBe(0)
})

it('respects relay unlocks and advances the clock during sector travel', () => {
  controller.start('new')
  const s = controller.state
  const start = { x: s.x, y: s.y, time: s.time }
  controller.travel('dunes')
  expect(s).toMatchObject(start)
  s.structures.push('relay')
  s.discovered.push('dunes')
  controller.travel('dunes')
  expect(s.time).toBeGreaterThan(start.time)
  expect(s.x).not.toBe(start.x)
})
