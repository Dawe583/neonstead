import { hash } from './pixels'

export function waterSparkleSlots(tx: number, ty: number) {
  return hash(tx, ty, 19) < .35 ? 1 : 0
}

