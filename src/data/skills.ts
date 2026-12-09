import type { CrewId } from './colony'

export const SKILLS = {
  reclamation: { name: 'Reclamation', effect: '+1 circuit from each wreck.' },
  fieldKit: { name: 'Field Kit', effect: 'Salvaging costs no energy.' },
  metalwork: { name: 'Metalwork', effect: '+1 alloy per day from the Scrap Foundry.' },
  masterBuilder: { name: 'Master Builder', effect: 'Colony upgrades cost 1 fewer alloy.' },
  triage: { name: 'Triage', effect: 'Eating Lumenleaf restores 2 more energy.' },
  reserveCell: { name: 'Reserve Cell', effect: '+4 maximum energy.' },
  botany: { name: 'Botany', effect: '+1 Lumenleaf per harvest.' },
  seedBank: { name: 'Seed Bank', effect: '+1 Glowseed per harvest.' },
  pathfinder: { name: 'Pathfinder', effect: '+15 expedition XP on first entry to each region.' },
  fieldArchive: { name: 'Field Archive', effect: 'Discovering a region also yields 1 circuit.' },
  signalSweep: { name: 'Signal Sweep', effect: '+1 circuit per day from the Sky Scanner.' },
  uplink: { name: 'Uplink', effect: '+10 XP per recruit at dawn with a Tier II or III Signal Relay.' },
  rigging: { name: 'Rapid Rigging', effect: 'Construction and upgrades cost 1 less energy.' },
  mobileForge: { name: 'Mobile Forge', effect: 'Construction and upgrades cost no energy.' },
  fieldcraft: { name: 'Fieldcraft', effect: 'Tilling costs no energy.' },
  logistics: { name: 'Logistics', effect: 'Harvesting costs no energy.' },
} as const

export type SkillId = keyof typeof SKILLS
export const skillBranches: Record<CrewId, [{ name: string; skills: [SkillId, SkillId] }, { name: string; skills: [SkillId, SkillId] }]> = {
  kael: [
    { name: 'Wreck recovery', skills: ['reclamation', 'fieldKit'] },
    { name: 'Colony engineering', skills: ['metalwork', 'masterBuilder'] },
  ],
  nova: [
    { name: 'Field medicine', skills: ['triage', 'reserveCell'] },
    { name: 'Crop science', skills: ['botany', 'seedBank'] },
  ],
  lyra: [
    { name: 'Cartography', skills: ['pathfinder', 'fieldArchive'] },
    { name: 'Signal analysis', skills: ['signalSweep', 'uplink'] },
  ],
  jax: [
    { name: 'Heavy rigging', skills: ['rigging', 'mobileForge'] },
    { name: 'Field support', skills: ['fieldcraft', 'logistics'] },
  ],
}
