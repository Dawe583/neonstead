import { js as EasyStar } from 'easystarjs'
import { HEIGHT, WIDTH, walkable } from '../data/world'
import type { Point } from './state'

let pathfinder: EasyStar | undefined

function grid() {
  return Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: WIDTH }, (_, x) => walkable(x, y) ? 0 : 1))
}

function finder() {
  if (pathfinder) return pathfinder
  pathfinder = new EasyStar()
  pathfinder.setGrid(grid())
  pathfinder.setAcceptableTiles([0])
  pathfinder.enableSync()
  pathfinder.setIterationsPerCalculation(10000)
  return pathfinder
}

export function tilePath(from: Point, to: Point) {
  return new Promise<Point[] | null>(resolve => {
    const easy = finder()
    easy.findPath(from.x, from.y, to.x, to.y, path => resolve(path))
    easy.calculate()
  })
}
