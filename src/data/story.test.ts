import { describe, expect, it } from 'vitest'
import { CHAPTERS } from './story'

describe('chapter completion guidance', () => {
  it('gives every chapter a concise unlocked/changed summary', () => {
    for (const chapter of Object.values(CHAPTERS)) {
      expect(chapter.unlocked, chapter.name).toBeTruthy()
      expect(chapter.unlocked.length).toBeLessThan(130)
    }
    expect(CHAPTERS[2].unlocked).toContain('caravan camp')
    expect(CHAPTERS[5].unlocked).toContain('settler requests')
  })
})
