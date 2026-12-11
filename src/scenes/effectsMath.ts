import { hash } from './pixels'
import type { Zone } from '../data/world'

export function waterSparkleSlots(tx: number, ty: number) {
  return hash(tx, ty, 19) < .35 ? 1 : 0
}

export function ambientMoteDensity(zone: Zone) {
  return zone === 'canopy' ? .42 : .16
}
