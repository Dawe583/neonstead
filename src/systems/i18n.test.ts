import { expect, it } from 'vitest'
import { translate } from './i18n'

it('translates shell strings into Czech and English', () => {
  expect(translate('en', 'settings.title')).toBe('Settings')
  expect(translate('cs', 'settings.title')).toBe('Nastavení')
  expect(translate('cs', 'title.buildHome')).toBe('Postav domov.')
})

it('falls back to English and then to the key for missing translations', () => {
  expect(translate('cs', 'title.hearSignal')).toBe('Slyš signál.')
  expect(translate('en', 'missing.key')).toBe('missing.key')
})

it('interpolates values without changing surrounding translated text', () => {
  expect(translate('cs', 'pause.dayChapter', { day: '03', chapter: '02' })).toBe('DEN 03 · KAPITOLA 02 / 05')
})

it('localizes portable save transfer controls', () => {
  expect(translate('cs', 'saves.export')).toBe('Exportovat')
  expect(translate('cs', 'saves.import')).toBe('Importovat')
  expect(translate('cs', 'saves.exported')).toBe('Slot {slot} exportován do souboru.')
  expect(translate('cs', 'saves.imported')).toBe('Expedice importována do slotu {slot}.')
  expect(translate('cs', 'saves.importFailed')).toBe('Soubor expedice nejde použít.')
})
