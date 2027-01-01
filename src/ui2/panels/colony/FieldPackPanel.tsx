import type { State } from '../../../systems/state'
import { selectPack } from './colonyViewModel'
import { ColonyModal, ModalHeader } from './modal'
import './colony.css'

export interface FieldPackViewProps {
  state: State
  onEat: () => void
  onShareMeal: () => void
}

/** Field pack content: inventory slots plus eat / share-meal actions. */
export function FieldPackView({ state, onEat, onShareMeal }: FieldPackViewProps) {
  const pack = selectPack(state)
  const energyPct = Math.max(0, Math.min(100, (pack.energy / pack.energyMax) * 100))

  return (
    <div className="ncp-pack">
      <div className="ncp-pack__energy">
        <span className="ncp-pack__energylabel">Energy</span>
        <div className="ncp-progress" aria-hidden>
          <div className="ncp-progress__fill ncp-progress__fill--energy" style={{ width: `${energyPct}%` }} />
        </div>
        <span className="ncp-pack__energyvalue">{pack.energy}/{pack.energyMax}</span>
      </div>

      <ul className="ncp-pack__grid" aria-label="Inventory">
        {pack.items.map(item => (
          <li key={item.item} className={`ncp-slot${item.count > 0 ? ' ncp-slot--filled' : ''}`}>
            <span className="ncp-slot__count" aria-label={`${item.count} ${item.label}`}>{item.count}</span>
            <span className="ncp-slot__bar" style={{ background: item.color }} aria-hidden />
            <span className="ncp-slot__name" style={{ color: item.color }}>{item.label}</span>
          </li>
        ))}
      </ul>

      <div className="ncp-pack__actions">
        <section className="ncp-food">
          <div className="ncp-food__head">
            <h3>Eat Lumenleaf</h3>
            <span className="ncp-food__amount">{state.inventory.crop ?? 0} in pack</span>
          </div>
          <p className="ncp-food__desc">
            Eat one Lumenleaf to restore up to 4 energy (6 with Nova’s Triage training).
          </p>
          {pack.eatReason && <p id="ncp-eat-reason" className="ncp-food__reason" role="status">{pack.eatReason}</p>}
          <button
            type="button"
            className="ncp-btn ncp-btn--primary ncp-food__btn"
            disabled={!pack.canEat}
            aria-describedby={pack.eatReason ? 'ncp-eat-reason' : undefined}
            title={pack.eatReason ?? 'Eat one Lumenleaf'}
            onClick={onEat}
          >
            Eat Lumenleaf
          </button>
        </section>

        <section className="ncp-food">
          <div className="ncp-food__head">
            <h3>Share a meal</h3>
            <span className="ncp-food__amount">{state.inventory.emberRoot ?? 0} Emberroot</span>
          </div>
          <p className="ncp-food__desc">
            Slice one Emberroot into a shared colony meal. Grants +20 XP to the Warden and every recruit.
          </p>
          {pack.mealReason && <p id="ncp-meal-reason" className="ncp-food__reason" role="status">{pack.mealReason}</p>}
          <button
            type="button"
            className="ncp-btn ncp-btn--build ncp-food__btn"
            disabled={!pack.canShareMeal}
            aria-describedby={pack.mealReason ? 'ncp-meal-reason' : undefined}
            title={pack.mealReason ?? 'Share an Emberroot meal'}
            onClick={onShareMeal}
          >
            Share meal
          </button>
        </section>
      </div>
    </div>
  )
}

export interface FieldPackPanelProps extends FieldPackViewProps {
  onClose: () => void
}

/** Accessible modal wrapper around {@link FieldPackView}. */
export function FieldPackPanel({ state, onEat, onShareMeal, onClose }: FieldPackPanelProps) {
  return (
    <ColonyModal titleId="ncp-pack-title" label="Field pack" onClose={onClose} className="ncp-modal--pack">
      <ModalHeader kicker="Supplies & rations" titleId="ncp-pack-title" title="Field pack" onClose={onClose} closeLabel="Close field pack" />
      <div className="ncp-modal__body">
        <FieldPackView state={state} onEat={onEat} onShareMeal={onShareMeal} />
      </div>
    </ColonyModal>
  )
}
