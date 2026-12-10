import { weatherAt } from './weather'
import type { State } from './state'

export type CaravanCampVariant = 'day' | 'night' | 'weather'

export function caravanCampVariant(s: State): CaravanCampVariant {
  const weather = weatherAt('flats', s.day, s.time).kind
  if (weather === 'neon-rain' || weather === 'ember-dust') return 'weather'
  const hours = s.time / 60
  return hours < 5.5 || hours >= 19.5 ? 'night' : 'day'
}
