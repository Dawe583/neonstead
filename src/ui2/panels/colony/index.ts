/**
 * L19 — Colony panels lane barrel.
 * Orchestrator mounts the modal panels (or embeds the *View exports) and
 * wires the action callbacks to GameController3D / systems actions.
 */
export { ColonyPlansPanel, ColonyPlansView } from './ColonyPlansPanel'
export type { ColonyPlansPanelProps, ColonyPlansViewProps } from './ColonyPlansPanel'

export { CrewPanel, CrewView } from './CrewPanel'
export type { CrewPanelProps, CrewViewProps } from './CrewPanel'

export { FieldPackPanel, FieldPackView } from './FieldPackPanel'
export type { FieldPackPanelProps, FieldPackViewProps } from './FieldPackPanel'

export { ColonyModal, ModalHeader } from './modal'
export type { ColonyModalProps } from './modal'

export {
  selectColony,
  selectSummary,
  selectFacilities,
  selectCrew,
  selectPack,
  selectDecorations,
  costRows,
  costText,
  itemLabel,
} from './colonyViewModel'
export type {
  ColonyViewModel,
  ColonySummaryVM,
  FacilityVM,
  FacilityStatus,
  CrewCardVM,
  CrewBranchVM,
  SkillVM,
  SkillStatus,
  PackVM,
  PackItemVM,
  DecorationsVM,
  DecorationVM,
  CostRowVM,
} from './colonyViewModel'
