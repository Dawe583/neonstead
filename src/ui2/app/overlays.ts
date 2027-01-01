/**
 * Single-overlay state for the Neonstead 2.5D composition root.
 *
 * Exactly one modal/overlay is mounted at a time; `null` is free play.
 * The save archive and photo mode are opened from the pause menu / HUD while
 * the eight dock targets are the primary panel entries.
 */
export type OverlayId =
  | 'pause'
  | 'settings'
  | 'saves'
  | 'journal'
  | 'casebook'
  | 'colony'
  | 'crew'
  | 'pack'
  | 'atlas'
  | 'photo'

/** Entries exposed by the right-edge AppDock rail. */
export type DockOverlayId = Extract<
  OverlayId,
  | 'atlas'
  | 'journal'
  | 'casebook'
  | 'colony'
  | 'crew'
  | 'pack'
  | 'settings'
  | 'pause'
>
