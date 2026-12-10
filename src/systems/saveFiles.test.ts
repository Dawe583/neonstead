import { expect, it } from 'vitest'
import { portableSaveFilename } from './saveFiles'

it('names portable saves with game version and slot', () => {
  expect(portableSaveFilename(2, '0.2.0')).toBe('neonstead-expedition-v0.2.0-slot-2.json')
})
