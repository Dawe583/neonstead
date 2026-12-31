/**
 * L20 system panels barrel — settings + save-slot archive, plus the pure
 * settings/slot view model and the audio bridge adapter.
 */
export { SettingsPanel } from './SettingsPanel'
export type { SettingsPanelProps } from './SettingsPanel'

export { SaveSlotsPanel } from './SaveSlotsPanel'
export type { SaveSlotsPanelProps, LoadedSaveSource } from './SaveSlotsPanel'

export { createAudioBridge } from './audioBridge'
export type { SystemAudioBridge, GameAudioVolumeLike } from './audioBridge'

export * from './settingsViewModel'
