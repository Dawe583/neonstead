import type { CSSProperties } from 'react'
import type { State } from '../../../systems/state'
import type { CrewId } from '../../../data/colony'
import type { SkillId } from '../../../data/skills'
import { selectCrew, type CrewCardVM, type SkillVM } from './colonyViewModel'
import { ColonyModal, ModalHeader } from './modal'
import './colony.css'

export interface CrewViewProps {
  state: State
  onTrain: (crewId: CrewId, skillId: SkillId) => void
}

function initials(name: string): string {
  return name.split(/\s+/).map(part => part[0] ?? '').slice(0, 2).join('').toUpperCase()
}

function SkillRow({ crewId, skill, onTrain }: {
  crewId: CrewId
  skill: SkillVM
  onTrain: (crewId: CrewId, skillId: SkillId) => void
}) {
  const lockedReason = skill.status === 'no-points'
    ? 'No skill points available — crew earn 1 SP at levels 3, 5, 7 and 9.'
    : skill.status === 'locked'
      ? `Requires crew level ${skill.levelRequirement}${skill.prerequisite ? ` and ${skill.prerequisite}` : ''}.`
      : undefined

  return (
    <div className={`ncp-skill ncp-skill--${skill.status}`}>
      <div className="ncp-skill__main">
        <div className="ncp-skill__name">
          {skill.name}
          <span className="ncp-skill__req">
            LV {skill.levelRequirement}
            {skill.prerequisite ? ` · Requires ${skill.prerequisite}` : ''}
          </span>
        </div>
        <p className="ncp-skill__effect">{skill.effect}</p>
      </div>
      <button
        type="button"
        className={`ncp-btn ncp-btn--sm ${skill.enabled ? 'ncp-btn--primary' : 'ncp-btn--ghost'}`}
        disabled={!skill.enabled}
        title={lockedReason ?? skill.ctaLabel}
        aria-label={`${skill.ctaLabel}: ${skill.name}`}
        onClick={() => onTrain(crewId, skill.id)}
      >
        {skill.ctaLabel}
      </button>
    </div>
  )
}

function CrewCard({ crew, onTrain }: {
  crew: CrewCardVM
  onTrain: (crewId: CrewId, skillId: SkillId) => void
}) {
  const xpPct = Math.max(0, Math.min(100, (crew.xpIntoLevel / crew.xpForNext) * 100))
  return (
    <article
      className={`ncp-crew${crew.recruited ? '' : ' ncp-crew--away'}`}
      style={{ '--crew-color': crew.color } as CSSProperties & Record<'--crew-color', string>}
    >
      <header className="ncp-crew__head">
        <span className="ncp-crew__avatar" aria-hidden>{initials(crew.name)}</span>
        <div className="ncp-crew__id">
          <h3 className="ncp-crew__name">{crew.name}</h3>
          <div className="ncp-crew__role">{crew.role}</div>
        </div>
        <div className="ncp-crew__level">
          {crew.recruited ? (
            <>
              <span className="ncp-crew__lv">LV {crew.level}</span>
              <span className={`ncp-crew__sp${crew.skillPoints > 0 ? ' ncp-crew__sp--ready' : ''}`}>
                {crew.skillPoints} SP
              </span>
            </>
          ) : (
            <span className="ncp-status ncp-status--unbuilt">Not recruited</span>
          )}
        </div>
      </header>

      {crew.recruited ? (
        <>
          <div className="ncp-crew__xprow">
            <div className="ncp-progress ncp-progress--thin" aria-hidden>
              <div className="ncp-progress__fill" style={{ width: `${xpPct}%` }} />
            </div>
            <span className="ncp-crew__xp">{crew.xpIntoLevel}/{crew.xpForNext} XP</span>
          </div>
          <p className="ncp-crew__perk">{crew.perk}{crew.level >= 2 ? ' · Active' : ''}</p>
        </>
      ) : (
        <p className="ncp-crew__perk ncp-crew__perk--away">Find this specialist in the colony and recruit them to unlock their skill branches.</p>
      )}

      <div className="ncp-crew__branches">
        {crew.branches.map(branch => (
          <section key={branch.name} className="ncp-branch">
            <h4 className="ncp-branch__title">{branch.name}</h4>
            {branch.skills.map(skill => (
              <SkillRow key={skill.id} crewId={crew.id} skill={skill} onTrain={onTrain} />
            ))}
          </section>
        ))}
      </div>
    </article>
  )
}

/** Crew roster + skill training content. */
export function CrewView({ state, onTrain }: CrewViewProps) {
  const crew = selectCrew(state)
  const availablePoints = crew.reduce((total, member) => total + member.skillPoints, 0)
  return (
    <div className="ncp-crew-panel">
      <div className="ncp-summary" aria-label="Crew summary">
        <span className="ncp-summary__item"><b>{crew.filter(c => c.recruited).length}/4</b> crew recruited</span>
        <span className={`ncp-summary__item${availablePoints > 0 ? ' ncp-summary__item--glow' : ''}`}>
          <b>{availablePoints}</b> skill point{availablePoints === 1 ? '' : 's'} available
        </span>
        <span className="ncp-summary__hint">Crew earn 1 SP at levels 3, 5, 7 and 9.</span>
      </div>
      <div className="ncp-crew-grid">
        {crew.map(member => (
          <CrewCard key={member.id} crew={member} onTrain={onTrain} />
        ))}
      </div>
    </div>
  )
}

export interface CrewPanelProps extends CrewViewProps {
  onClose: () => void
}

/** Accessible modal wrapper around {@link CrewView}. */
export function CrewPanel({ state, onTrain, onClose }: CrewPanelProps) {
  return (
    <ColonyModal titleId="ncp-crew-title" label="Crew skills" onClose={onClose} className="ncp-modal--wide">
      <ModalHeader kicker="Expedition training" titleId="ncp-crew-title" title="Crew & skills" onClose={onClose} closeLabel="Close crew panel" />
      <div className="ncp-modal__body">
        <CrewView state={state} onTrain={onTrain} />
      </div>
    </ColonyModal>
  )
}
