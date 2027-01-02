# W08 — Audio bridge integration

Exports:
- `src/game3d/audio/audioSession.ts`: `createAudioSession(audio)`, `syncSettingsToAudio(settings, audio)`,
  `toVolume100`, `fromVolume100`, types `GameAudioLike`, `Volumes`, `AudioSession`
- `src/game3d/audio/cues.ts`: `ALL_CUES`, `isCue`, `EFFECT_CUES`, `INTERACTION_EFFECTS`, `effectCue`,
  `FOOTSTEP_INTERVAL_MS`, `MAX_FOOTSTEP_DT`, `initialFootstepState`, `stepFootsteps`,
  `CLEAR_AMBIENCE`, `clamp01`, `weatherAmbienceLevel`, `normalizeWeatherAmbience`, types `FootstepState`, `FootstepResult`, `WeatherAmbienceState`

Wire in `GameController3D` / `App`:
```ts
import { GameAudio } from '../systems/audio'
import { createAudioSession } from './audio/audioSession'

const session = createAudioSession(new GameAudio())
// first user gesture: await session.unlock()
// on settings change: session.applySettings(loadSettings())
// on interact effect: session.playEffect(report.effect)
// per frame: session.playFootstep(player.moving, dt)
// on zone weather change: session.setWeatherAmbience(weatherAt(zone, day, time))
// <SettingsPanel audio={{ setMaster: v => session.setMaster(v), ... }} />
```
0..1 normalized volumes are converted to the 0..100 `GameAudio` API; mute/unmute restores
the pre-mute master. No AudioContext is created by this module.

Shared changes requested: none.
