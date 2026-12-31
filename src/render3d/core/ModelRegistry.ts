import type { BuiltModel, ModelContext, ModelFactory } from '../contracts'

/**
 * Explicit factory registry. Lane modules register their procedural models
 * with stable kind ids (e.g. "building:habitat", "actor:warden").
 *
 * The app entry imports src/render3d/models/index.ts for side-effect
 * registration. Lane unit tests import their own factory directly, so a
 * half-finished sibling lane can never break a focused test run.
 */
const factories = new Map<string, ModelFactory>()

export function registerModel<Desc = Record<string, unknown>>(kind: string, factory: ModelFactory<Desc>): void {
  if (factories.has(kind)) {
    // Duplicate registration is a wiring bug, not a silent override.
    throw new Error(`Model factory already registered for "${kind}"`)
  }
  factories.set(kind, factory as ModelFactory)
}

export function hasModel(kind: string): boolean {
  return factories.has(kind)
}

export function registeredKinds(): string[] {
  return [...factories.keys()].sort()
}

export function createModel<Desc>(kind: string, desc: Desc, ctx: ModelContext): BuiltModel | null {
  const factory = factories.get(kind)
  if (!factory) return null
  return factory(desc as Record<string, unknown>, ctx)
}
