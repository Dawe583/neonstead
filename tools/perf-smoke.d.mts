export interface RendererSmokeMetrics {
  frames: number
  flushes: number
  visibleObjects: number
  hudVisibleObjects?: number
  effectCommands?: number
  bloomArea?: number
  typewriterRepaints?: number
  walkingRepaints?: number
}

export interface RendererSmokeBudget {
  minFrames: number
  maxFlushesPerFrame: number
  maxVisibleObjects: number
  maxHudVisibleObjects: number
  maxEffectCommands: number
  maxBloomArea: number
  maxTypewriterRepaints: number
  maxWalkingRepaints: number
}

export const BUDGET: RendererSmokeBudget
export function evaluateBudget(metrics: RendererSmokeMetrics, budget?: RendererSmokeBudget): string[]
export function findBrowser(env?: NodeJS.ProcessEnv, platform?: NodeJS.Platform): string
export function measureProduction(port?: number): Promise<RendererSmokeMetrics>
