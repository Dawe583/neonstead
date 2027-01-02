# W28 integration — a11y utilities + static audit

Owned: `src/ui2/a11y/**`. No shared files modified.

## Exports (`src/ui2/a11y/index.ts`)

Utilities: `contrastRatio`, `relativeLuminance`, `meetsContrast`, `auditContrastPairs`, `focusableElements`, `isTabKey`, `isActivationKey`, `trapTabKey`, `meetsTouchTarget`, `prefersReducedMotion`, `accessibleName`, constants `FOCUSABLE_SELECTOR`, `FOCUS_RING`, `MIN_TOUCH_TARGET`, type `ContrastPair`.

Audit: `runA11yAudit`, `collectWave1Sources`, `formatA11ySummary`, `WAVE1_UI_DIRS`, `WAVE1_UI_FILES`, `DEFAULT_UI_ROOT`, types `A11yAuditReport`, `A11yFinding`, `A11yRule`, `A11ySeverity`.

## Wire into App / components (orchestrator)

```tsx
import { prefersReducedMotion } from './a11y'
import './a11y' // imports a11y.css once

const reduced = prefersReducedMotion() || settings.motion === 'off'
```

`a11y.css` provides `.n3d-a11y-focus` (visible focus ring), `.n3d-a11y-target`
(44px min) and a global `@media (prefers-reduced-motion: reduce)` override; the
orchestrator may import the barrel once in `App.tsx`. Use `trapTabKey` for any
custom overlay without the design-system `Modal`, and `auditContrastPairs` when
new theme tokens are introduced.

## Audit report

`src/ui2/a11y/a11y-report.md` summarises the deterministic static scan produced
by `runA11yAudit()` over Wave 1 UI paths (no browser or runtime claims).

## Shared change requested

None. Findings are reported honestly in `a11y-report.md`; resolving them belongs
to the owning Wave 1/W25 lanes, not this lane.
