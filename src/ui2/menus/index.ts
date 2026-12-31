/**
 * L20 menu overlays barrel — title, pause, ending, photo mode, confirm.
 * All components are controlled via props/callbacks and own no game state.
 */
export { TitleScreen } from './TitleScreen'
export type { TitleScreenProps } from './TitleScreen'

export { PauseMenu } from './PauseMenu'
export type { PauseMenuProps } from './PauseMenu'

export { EndingCard } from './EndingCard'
export type { EndingCardProps } from './EndingCard'

export { PhotoModeOverlay, clampPhotoZoom, PHOTO_ZOOM_MIN, PHOTO_ZOOM_MAX, PHOTO_ZOOM_STEP } from './PhotoModeOverlay'
export type { PhotoModeOverlayProps } from './PhotoModeOverlay'

export { ConfirmDialog } from './ConfirmDialog'
export type { ConfirmDialogProps } from './ConfirmDialog'

export { Modal, Button, IconButton, cx } from './controls'
export type { ModalProps, ButtonProps, ButtonVariant, ButtonSize, IconButtonProps } from './controls'

export { ACTION_LABELS } from './inputLabels'
