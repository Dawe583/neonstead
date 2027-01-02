# W10 — Save parity integration

Exports (`src/game3d/saveParity/saveParity.ts`):
- `INTRODUCED_AT`, `LEGACY_FIXTURE_VERSIONS`, `seedLegacySave(version, overrides)`
- `canonicalGameplay(s)`, `snapshotState(s)`, `stateDigest(s)`, `assertRoundTrip(expected, actual, context?, options?)`
- `withIsolatedStorage(fn)` (overloads for sync and async)

No save schema changes: the 3D client calls the same `load()`, `save()`, `saveSlot()`, `loadSlot()`,
`exportPortableState()`, `importPortableState()` from `src/systems/state.ts`. Slot injection into
`GameController3D` uses its existing `loadState(state)`:
```ts
import { load, loadSlot, importPortableState } from '../systems/state'

const decoded = importPortableState(fileText) // or loadSlot(slot) / load()
if (decoded) controller.loadState(decoded)
```
Use `assertRoundTrip` / `stateDigest` in parity tests to verify old saves migrate without altering
gameplay progress, and `withIsolatedStorage` to isolate `localStorage` in tests.

Shared changes requested: none.
