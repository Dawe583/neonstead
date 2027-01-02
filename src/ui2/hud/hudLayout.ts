/**
 * Pure HUD layout budget + accessibility helpers for W25.
 *
 * At 1280px the objective card occupies 440px of the 3-column top grid, giving
 * the right column ~385px. The old single-row resource bar (4 chips + 3 icon
 * buttons ≈ 497px) overflowed that column and wrapped over the right-edge
 * minimap rail (top = margin + 120px). Splitting the right stack into a
 * clock/actions header row and a resource-chip row keeps both rows inside the
 * column and the whole stack above the rail.
 */

export const HUD_MIN_TARGET_PX = 44
/** Rail offset from the top HUD margin (matches `.n3d-app-rail` in app.css). */
export const HUD_RAIL_TOP_OFFSET_PX = 120
export const HUD_OBJECTIVE_MAX_PX = 440
export const HUD_TOP_GRID_GAP_PX = 14
export const HUD_ICON_BUTTON_PX = 44
export const HUD_QUICK_ACTION_GAP_PX = 6

export interface HudBudgetOptions {
  /** Number of quick-action icon buttons in the header row (0..3). */
  actionCount?: number
  /** Number of resource chips in the second row (default 4). */
  chipCount?: number
}

export interface HudLayoutBudget {
  viewportWidth: number
  hudMargin: number
  /** Maximum width of the top-right column without colliding with the objective. */
  rightColumnMax: number
  /** Maximum width of a single resource chip row. */
  resourceRowMax: number
  /** Whether the resource chips are estimated to need two rows. */
  compact: boolean
  /** Estimated height of the two-row top-right stack in CSS px. */
  estimatedStackHeight: number
  /** True when the stack fits above the minimap rail. */
  clearsMinimapRail: boolean
  minTargetPx: number
}

export interface HudControlA11y {
  name: string | null | undefined
  interactive: boolean
  targetPx?: number
}

export interface HudA11yIssue {
  name: string
  reason: 'missing-name' | 'small-target'
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value))
}

/** HUD margin for a viewport width (mirrors `--n3d-hud-margin` in tokens.css). */
export function hudMarginFor(viewportWidth: number): number {
  const w = Number.isFinite(viewportWidth) ? Math.max(0, viewportWidth) : 1280
  return clamp(0.016 * w, 10, 22)
}

/** Compute the top-right width/height budget for a desktop or compact viewport. */
export function hudLayoutBudget(
  viewportWidth: number,
  options: HudBudgetOptions = {},
): HudLayoutBudget {
  const w = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1280
  const hudMargin = hudMarginFor(w)
  const actions = clamp(Math.round(options.actionCount ?? 3), 0, 3)
  const chips = clamp(Math.round(options.chipCount ?? 4), 1, 6)

  let rightColumnMax: number
  if (w > 1080) {
    const objective = Math.min(HUD_OBJECTIVE_MAX_PX, 0.38 * w)
    const free = w - 2 * hudMargin - 2 * HUD_TOP_GRID_GAP_PX - objective
    rightColumnMax = Math.max(220, free / 2)
  } else {
    // Center column is hidden below 1080px; 150px is reserved for brand/location.
    rightColumnMax = Math.max(200, w - 2 * hudMargin - 2 * HUD_TOP_GRID_GAP_PX - 150)
  }

  // Compact chips (~76px each + 6px gaps); two rows when they cannot fit one.
  const chipRowWidth = chips * 76 + (chips - 1) * 6
  const compact = chipRowWidth > rightColumnMax
  const estimatedStackHeight = 50 + 8 + (compact ? 62 : 30)

  return {
    viewportWidth: w,
    hudMargin,
    rightColumnMax: Math.round(rightColumnMax),
    resourceRowMax: Math.round(rightColumnMax),
    compact,
    estimatedStackHeight,
    clearsMinimapRail: estimatedStackHeight <= HUD_RAIL_TOP_OFFSET_PX,
    minTargetPx: HUD_MIN_TARGET_PX,
  }
}

/** True when a top-right stack of `stackHeight` stays clear of the minimap rail. */
export function clearsMinimapRail(
  stackHeight: number,
  railTopOffset = HUD_RAIL_TOP_OFFSET_PX,
): boolean {
  return Number.isFinite(stackHeight) && stackHeight <= railTopOffset
}

/** Audit interactive control descriptors for accessible names and 44px targets. */
export function hudA11yAudit(controls: readonly HudControlA11y[]): HudA11yIssue[] {
  const issues: HudA11yIssue[] = []
  for (const [index, control] of controls.entries()) {
    const name = control.name?.trim() || `control #${index + 1}`
    if (control.interactive && !control.name?.trim()) {
      issues.push({ name, reason: 'missing-name' })
    }
    if (control.interactive && control.targetPx !== undefined && control.targetPx < HUD_MIN_TARGET_PX) {
      issues.push({ name, reason: 'small-target' })
    }
  }
  return issues
}
