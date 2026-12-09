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

it('localizes expedition archive labels', () => {
  expect(translate('cs', 'saves.kicker')).toBe('✦  ARCHIV EXPEDICE')
  expect(translate('cs', 'saves.title')).toBe('Sloty uložených her')
  expect(translate('cs', 'saves.empty')).toBe('SLOT {slot} · PRÁZDNÝ')
  expect(translate('cs', 'saves.save')).toBe('Uložit')
  expect(translate('cs', 'saves.load')).toBe('Načíst')
  expect(translate('cs', 'saves.saved')).toBe('Expedice archivována do slotu {slot}.')
  expect(translate('cs', 'saves.restored')).toBe('Expedice obnovena ze slotu {slot}.')
})

it('localizes expedition archive metadata and explanatory copy', () => {
  expect(translate('cs', 'saves.summary')).toBe('SLOT {slot} · DEN {day} · KAPITOLA {chapter}')
  expect(translate('cs', 'saves.savedAt')).toBe('Uloženo v {time}')
  expect(translate('cs', 'saves.emptyCopy')).toBe('Zatím tu není archivovaná žádná expedice')
  expect(translate('cs', 'saves.footer')).toBe('Sloty jsou ruční archivy — expedice se při hraní také automaticky ukládá.')
})
