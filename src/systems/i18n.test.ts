import { expect, it } from 'vitest'
import { translate } from './i18n'

it('translates shell strings in English', () => {
  expect(translate('en', 'settings.title')).toBe('Settings')
  expect(translate('en', 'title.buildHome')).toBe('Build a home.')
  expect(translate('en', 'title.hearSignal')).toBe('Hear the signal.')
})

it('falls back to the key for missing translations', () => {
  expect(translate('en', 'missing.key')).toBe('missing.key')
})

it('interpolates values without changing surrounding text', () => {
  expect(translate('en', 'pause.dayChapter', { day: '03', chapter: '02' })).toBe('FIELD MENU · DAY 03 · CHAPTER 02 / 05')
})

it('provides portable save transfer and archive copy', () => {
  expect(translate('en', 'saves.export')).toBe('Export')
  expect(translate('en', 'saves.import')).toBe('Import')
  expect(translate('en', 'saves.kicker')).toBe('✦  EXPEDITION ARCHIVE')
  expect(translate('en', 'saves.summary')).toBe('SLOT {slot} · DAY {day} · CHAPTER {chapter}')
  expect(translate('en', 'saves.footer')).toBe('Slots are manual archives — the expedition also autosaves as you play.')
})
