# W07 — Interaction feedback integration

Exports (`src/game3d/feedback/index.ts`):
- `INTERACTION_EFFECTS`, `EFFECT_FEEDBACK`, `effectFeedback(effect)`, `effectFeedbackColor(effect)`
- `targetFromState(s)` (alias `feedbackTargetPoint(s)`), `applyFeedback(effects, s, effect)`
- types `InteractionFeedback`, `FeedbackPoint`, `FeedbackTone`

Wire in `GameController3D` after `interact(s)` returns `{ effect }`:
```ts
import { applyFeedback, effectFeedback } from './feedback'
import { createAudioSession } from '../audio/audioSession'

// on interact:
const report = interact(this.state)
if (report.effect) {
  applyFeedback(this.world.effects, this.state, report.effect)
  this.audio.playEffect(report.effect)
}
// `applyFeedback` accepts any Pick<EffectsLayer, 'burst' | 'setTarget'> (World3D.effects or a test double).
```
`applyFeedback` uses `currentTarget(s)` + `world(target)` (simulation px), so bursts/marker always
match the same anchor as `interact`. Colors mirror `sparkColors` in `ColonyScene.ts` and
`BURST_COLORS`/`BURST_COUNTS` in `render3d/effects/particleMath.ts`.

Shared changes requested: none.
