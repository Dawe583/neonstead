export const CALIBRATION_PHASES = {
  amber: { label: 'Amber phase' },
  cyan: { label: 'Cyan phase' },
  violet: { label: 'Violet phase' },
} as const
export type CalibrationPhase = keyof typeof CALIBRATION_PHASES
export const calibrationPhaseOrder = Object.keys(CALIBRATION_PHASES) as CalibrationPhase[]
