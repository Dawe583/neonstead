import { START } from '../data/colony'
import { translate } from './i18n'
import type { Language } from './i18n'
import { bindingLabel } from './input'
import type { InputBindings } from './input'
import { canFastTravel, currentTarget, maxEnergy, onlyVaultSample, world } from './state'
import type { State } from './state'

export const hintIds = ['move', 'interact', 'quickUse', 'menu', 'fastTravel', 'decorate'] as const
export type HintId = typeof hintIds[number]

export function movementComplete(s: State) {
  const start = world(START)
  return Math.hypot(s.x - start.x, s.y - start.y) >= 18 || s.day > 1
}

export function activeHint(s: State, dismissedHints: readonly string[]): HintId | undefined {
  if (!dismissedHints.includes('move') && !movementComplete(s)) return 'move'
  const target = currentTarget(s)
  if (!dismissedHints.includes('decorate') && target?.type === 'decorate' && !s.decorations.includes(target.id)) return 'decorate'
  if (!dismissedHints.includes('interact') && target) return 'interact'
  if (!dismissedHints.includes('quickUse') && s.energy < maxEnergy(s)
    && !onlyVaultSample(s) && (s.inventory.crop > 0 || s.inventory.emberRoot > 0)) return 'quickUse'
  if (!dismissedHints.includes('menu') && movementComplete(s)) return 'menu'
  if (!dismissedHints.includes('fastTravel') && canFastTravel(s)) return 'fastTravel'
  return undefined
}

export function hintMessage(id: HintId, language: Language, bindings: InputBindings, touch = false) {
  if (touch && id !== 'fastTravel') return translate(language, 'touch.' + id)
  const values = {
    up: bindingLabel(bindings.up),
    left: bindingLabel(bindings.left),
    down: bindingLabel(bindings.down),
    right: bindingLabel(bindings.right),
    action: bindingLabel(bindings.action),
    food: bindingLabel(bindings.food),
    meal: bindingLabel(bindings.meal),
    menu: bindingLabel(bindings.menu),
  }
  return translate(language, 'hint.' + id, values)
}
