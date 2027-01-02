# W24 — Settings runtime

## Exports (`src/ui2/settings-runtime/index.ts`)
- `applySettings(settings, ctx)`, `resolveAppliedSettings`, `useSettingsRuntime`
- `settingsCssVars`, `resolveMotion`, `qualityDprCap`, `resolvePixelRatio`
- Constants `HUD_SCALE_VAR` (`--n3d-hud-scale`), `MOTION_ATTR` (`data-n3d-motion`),
  `QUALITY_ATTR` (`data-n3d-quality`)
- Types `ApplySettingsContext`, `AppliedSettings`, `AudioSettingsTarget`,
  `RendererPixelRatioTarget`
- CSS: `settings.css` (orchestrator imports once)

## Wire into `App.tsx` / `Engine3D` (orchestrator-owned)
```tsx
import './settings-runtime/settings.css'
import { applySettings } from './settings-runtime'

const [settings, setSettings] = useState(() => loadSettings())

useEffect(() => {
  applySettings(settings, {
    renderer: engineRef.current?.renderer,
    audio: gameAudioRef.current, // GameAudio implements setVolume/music/effects
    media: typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null,
    devicePixelRatio: window.devicePixelRatio,
  })
}, [settings, entered])
```
Import `settings.css` after `tokens.css` / `shell.css`. `applySettings` writes
`--n3d-hud-scale` (0.8/1/1.2), `data-n3d-motion` (`on`/`off`) and
`data-n3d-quality` (`fast`/`sharp`/`auto`) to `<html>` by default, sets the
renderer pixel-ratio cap (fast = 1x, sharp/auto = up to 2x), and syncs
`GameAudio` volumes 0–100.

## Shared change requested
- `App.tsx` should call `applySettings` on mount and on every `SettingsPanel`
  change; expose `engineRef.current.renderer` for DPR updates. OS reduced-motion
  changes should trigger a re-apply via `matchMedia.addEventListener('change')`.
