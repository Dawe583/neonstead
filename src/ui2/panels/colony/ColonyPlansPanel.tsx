import type { State } from '../../../systems/state'
import type { Structure } from '../../../data/colony'
import { selectDecorations, selectFacilities, selectSummary, type FacilityVM } from './colonyViewModel'
import { ColonyModal, ModalHeader } from './modal'
import './colony.css'

export interface ColonyPlansViewProps {
  state: State
  onBuild: (id: Structure) => void
  onUpgrade: (id: Structure) => void
}

function TierPips({ tier }: { tier: 0 | 1 | 2 | 3 }) {
  return (
    <span className="ncp-pips" aria-label={tier === 0 ? 'Not built' : `Tier ${tier} of 3`}>
      {[1, 2, 3].map(n => (
        <span key={n} className={`ncp-pip${tier >= n ? ' ncp-pip--on' : ''}`} aria-hidden />
      ))}
    </span>
  )
}

function FacilityCard({ facility, onBuild, onUpgrade }: {
  facility: FacilityVM
  onBuild: (id: Structure) => void
  onUpgrade: (id: Structure) => void
}) {
  const reasonId = `ncp-facility-reason-${facility.id}`
  const isUpgrade = facility.action === 'upgrade'

  return (
    <article className={`ncp-facility ncp-facility--${facility.status}`}>
      <header className="ncp-facility__head">
        <h3 className="ncp-facility__name">{facility.name}</h3>
        <span className={`ncp-status ncp-status--${facility.status}`}>{facility.statusLabel}</span>
      </header>

      <div className="ncp-facility__tierrow">
        <TierPips tier={facility.tier} />
        {facility.tierRoman && <span className="ncp-facility__roman">Tier {facility.tierRoman}</span>}
      </div>

      {facility.currentEffect && (
        <p className="ncp-facility__effect ncp-facility__effect--current">{facility.currentEffect}</p>
      )}

      {facility.nextTier !== null && facility.nextEffect && (
        <div className="ncp-facility__next">
          <div className="ncp-facility__nextlabel">
            Next · Tier {facility.nextTierRoman}
          </div>
          <p className="ncp-facility__effect">{facility.nextEffect}</p>
          {facility.costRows.length > 0 && (
            <ul className="ncp-costs" aria-label="Construction cost">
              {facility.costRows.map(row => (
                <li
                  key={row.item}
                  className={`ncp-cost${row.enough ? '' : ' ncp-cost--short'}`}
                  title={`${row.label}: ${row.have} held, ${row.need} needed`}
                >
                  <span className="ncp-cost__dot" style={{ background: row.color }} aria-hidden />
                  <b>{row.need}</b> {row.label}
                  <span className="ncp-cost__have">· {row.have} held</span>
                </li>
              ))}
              <li className={`ncp-cost ncp-cost--energy${facility.energyReady ? '' : ' ncp-cost--short'}`}>
                <span className="ncp-cost__dot ncp-cost__dot--energy" aria-hidden />
                <b>{facility.energyCost}</b> energy
              </li>
            </ul>
          )}
        </div>
      )}

      {facility.blockers.length > 0 && (
        <ul className="ncp-facility__blockers" id={reasonId}>
          {facility.blockers.map((blocker, i) => (
            <li key={i}>{blocker}</li>
          ))}
        </ul>
      )}

      <button
        type="button"
        className={`ncp-btn ${isUpgrade ? 'ncp-btn--primary' : 'ncp-btn--build'}`}
        disabled={!facility.enabled}
        aria-describedby={facility.blockers.length > 0 ? reasonId : undefined}
        title={facility.blockers.join(' ') || facility.ctaLabel}
        onClick={() => {
          if (facility.action === 'build') onBuild(facility.id)
          else if (facility.action === 'upgrade') onUpgrade(facility.id)
        }}
      >
        {facility.ctaLabel}
      </button>
    </article>
  )
}

/** Colony plans content: summary, all 8 facility cards, decoration progress. */
export function ColonyPlansView({ state, onBuild, onUpgrade }: ColonyPlansViewProps) {
  const summary = selectSummary(state)
  const facilities = selectFacilities(state)
  const decorations = selectDecorations(state)

  return (
    <div className="ncp-plans">
      <div className="ncp-summary" aria-label="Colony summary">
        <span className="ncp-summary__item"><b>{summary.builtCount}/{summary.totalCount}</b> facilities</span>
        <span className="ncp-summary__item"><b>{summary.residents}</b> residents{summary.capacity > 0 ? ` / ${summary.capacity} beds` : ''}</span>
        <span className="ncp-summary__item"><b>{summary.comfortLabel}</b> comfort</span>
        <span className="ncp-summary__item"><b>{summary.energy}/{summary.energyMax}</b> energy</span>
      </div>

      <div className="ncp-facility-grid">
        {facilities.map(facility => (
          <FacilityCard
            key={facility.id}
            facility={facility}
            onBuild={onBuild}
            onUpgrade={onUpgrade}
          />
        ))}
      </div>

      <section className="ncp-decor" aria-labelledby="ncp-decor-title">
        <div className="ncp-decor__head">
          <h3 id="ncp-decor-title" className="ncp-section-title">Colony square decorations</h3>
          <span className="ncp-decor__count">{decorations.placed}/{decorations.total} placed</span>
        </div>
        <div
          className="ncp-progress"
          role="progressbar"
          aria-valuenow={decorations.placed}
          aria-valuemin={0}
          aria-valuemax={decorations.total}
          aria-label="Decorations placed"
        >
          <div className="ncp-progress__fill" style={{ width: `${decorations.pct}%` }} />
        </div>
        <ul className="ncp-decor__grid">
          {decorations.items.map(item => (
            <li
              key={item.id}
              className={`ncp-decor__item${item.placed ? ' ncp-decor__item--placed' : ''}`}
              title={item.placed ? item.detail : `${item.name} — build at its marked plot`}
            >
              <span className="ncp-decor__check" aria-hidden>{item.placed ? '✓' : '◇'}</span>
              <span className="ncp-decor__name">{item.name}</span>
              {!item.placed && (
                <span className="ncp-decor__cost">
                  {item.costRows.map(row => `${row.need} ${row.label}`).join(' + ')}
                </span>
              )}
            </li>
          ))}
        </ul>
        {decorations.complete && <p className="ncp-decor__complete">Every fixed decoration plot is filled. The square glows.</p>}
      </section>
    </div>
  )
}

export interface ColonyPlansPanelProps extends ColonyPlansViewProps {
  onClose: () => void
}

/** Accessible modal wrapper around {@link ColonyPlansView}. */
export function ColonyPlansPanel({ state, onBuild, onUpgrade, onClose }: ColonyPlansPanelProps) {
  return (
    <ColonyModal titleId="ncp-plans-title" label="Colony plans" onClose={onClose} className="ncp-modal--wide">
      <ModalHeader kicker="Ember Flats · Architecture" titleId="ncp-plans-title" title="Colony plans" onClose={onClose} closeLabel="Close colony plans" />
      <div className="ncp-modal__body">
        <ColonyPlansView state={state} onBuild={onBuild} onUpgrade={onUpgrade} />
      </div>
    </ColonyModal>
  )
}
