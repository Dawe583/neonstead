/**
 * L18 — Full sector atlas modal.
 *
 * Open state is controlled by the parent (`open` + `onClose`). The dialog is
 * self-contained (the shared L16 Modal may not exist yet): role="dialog",
 * aria-modal, labelled title, Esc to close, a small focus trap, focus restore
 * and body-scroll lock. Travel is read-only in this lane: destination rows
 * call the optional `onTravel(zone)`; without it they render disabled.
 */
import './map.css'
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { Zone } from '../../data/world'
import type { MapRouteStop, MapViewModel, MapZoneVM } from './mapViewModel'
import { MapScene } from './MapScene'

export interface SectorAtlasModalProps {
  open: boolean
  onClose: () => void
  vm: MapViewModel
  /** Wave-2 wiring: perform fast travel to a sector. Optional in this lane. */
  onTravel?: (zone: Zone) => void
  className?: string
}

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function RouteBadges({ route }: { route: MapRouteStop }) {
  if (route.careReady === 0 && route.cacheOpen === 0) return null
  return (
    <span className="n3d-map-route__badges">
      {route.careReady > 0 && (
        <span className="n3d-map-badge n3d-map-badge--care" title="Care opportunities ready on arrival">
          Care ×{route.careReady}
        </span>
      )}
      {route.cacheOpen > 0 && (
        <span className="n3d-map-badge n3d-map-badge--cache" title="Charted cache locks open on arrival">
          Cache ×{route.cacheOpen}
        </span>
      )}
    </span>
  )
}

function ZoneDetail({ zone }: { zone: MapZoneVM }) {
  return (
    <div className="n3d-map-atlas__detail-card">
      <div className="n3d-map-atlas__detail-head">
        <span className="n3d-map-atlas__detail-swatch" style={{ backgroundColor: zone.color }} aria-hidden="true" />
        <h3 className="n3d-map-atlas__detail-title">{zone.name}</h3>
        {!zone.discovered && <span className="n3d-map-tag">Uncharted</span>}
      </div>
      <p className="n3d-map-atlas__blurb">{zone.blurb}</p>
      <dl className="n3d-map-weather">
        <div className="n3d-map-weather__item">
          <dt>Now</dt>
          <dd>{zone.weather.label}</dd>
        </div>
        <div className="n3d-map-weather__item">
          <dt>Tomorrow night</dt>
          <dd>{zone.forecast.label}</dd>
        </div>
        <div className="n3d-map-weather__item">
          <dt>Sites</dt>
          <dd>{zone.recoveredCount}/{zone.siteCount} recovered</dd>
        </div>
      </dl>
    </div>
  )
}

export function SectorAtlasModal({ open, onClose, vm, onTravel, className }: SectorAtlasModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const [pickedZone, setPickedZone] = useState<Zone | null>(null)

  // Reset the sector selection whenever the atlas is opened.
  useEffect(() => {
    if (open) setPickedZone(null)
  }, [open])

  // Focus the close button on open, lock background scroll, restore focus on close.
  useEffect(() => {
    if (!open) return
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 0)
    return () => {
      window.clearTimeout(focusTimer)
      document.body.style.overflow = previousOverflow
      restoreFocusRef.current?.focus?.()
      restoreFocusRef.current = null
    }
  }, [open])

  if (!open) return null

  const selectedZoneId = pickedZone ?? vm.player.zone
  const selectedZone = vm.zones.find(zone => zone.id === selectedZoneId) ?? vm.zones[0]
  const relayBuilt = vm.structures.some(structure => structure.id === 'relay' && structure.built)
  const travelHint = !relayBuilt
    ? 'Build a Signal Relay to unlock fast travel.'
    : vm.counts.zonesDiscovered <= 1
      ? 'Chart a second sector to unlock fast travel.'
      : 'No reachable sectors from here.'

  const focusableNodes = (): HTMLElement[] => {
    const root = dialogRef.current
    if (!root) return []
    // The selector already excludes disabled controls; the dialog only mounts
    // its content while open, so no layout/visibility filter is needed (and
    // offsetParent is null in non-layout test environments).
    return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
  }

  const onDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // The game listens on window; a modal must own its keys while open.
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const nodes = focusableNodes()
    if (nodes.length === 0) {
      event.preventDefault()
      return
    }
    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    const active = document.activeElement
    if (event.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  const overlayClasses = ['n3d-map-atlas', className].filter(Boolean).join(' ')

  return (
    <div
      className={overlayClasses}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className="n3d-map-atlas__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="n3d-map-atlas-title"
        aria-describedby="n3d-map-atlas-desc"
        onKeyDown={onDialogKeyDown}
      >
        <header className="n3d-map-atlas__head">
          <div className="n3d-map-atlas__heading">
            <div className="n3d-map-atlas__eyebrow">Sector Atlas</div>
            <h2 id="n3d-map-atlas-title" className="n3d-map-atlas__title">
              {selectedZone?.name ?? 'Frontier'} · {vm.progress}
            </h2>
            <p id="n3d-map-atlas-desc" className="n3d-map-atlas__sub">
              {vm.counts.zonesDiscovered}/{vm.counts.zonesTotal} sectors charted
              {' · '}
              {vm.counts.sitesRecovered}/{vm.counts.sitesTotal} sites recovered
              {' · '}
              {vm.counts.structuresBuilt}/{vm.counts.structuresTotal} colony structures
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="n3d-map-atlas__close"
            onClick={onClose}
            aria-label="Close sector atlas"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
              <path d="M3 3l12 12M15 3L3 15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="n3d-map-atlas__body">
          <div className="n3d-map-atlas__mapcol">
            <div className="n3d-map-atlas__mapframe">
              <MapScene vm={vm} variant="atlas" highlightZone={selectedZone?.id ?? null} />
              <span className="n3d-map-compass n3d-map-compass--lg" aria-hidden="true">
                <span className="n3d-map-compass__n">N</span>
                <span className="n3d-map-compass__needle" />
              </span>
            </div>
            <ul className="n3d-map-legend" aria-label="Map legend">
              <li className="n3d-map-legend__item">
                <span className="n3d-map-legend__swatch n3d-map-legend__swatch--you" aria-hidden="true" />
                You
              </li>
              <li className="n3d-map-legend__item">
                <span className="n3d-map-legend__swatch n3d-map-legend__swatch--structure" aria-hidden="true" />
                Colony pad
              </li>
              <li className="n3d-map-legend__item">
                <span className="n3d-map-legend__swatch n3d-map-legend__swatch--charted" aria-hidden="true" />
                Charted
              </li>
              <li className="n3d-map-legend__item">
                <span className="n3d-map-legend__swatch n3d-map-legend__swatch--recovered" aria-hidden="true" />
                Recovered
              </li>
              <li className="n3d-map-legend__item">
                <span className="n3d-map-legend__swatch n3d-map-legend__swatch--unknown" aria-hidden="true" />
                Uncharted
              </li>
              <li className="n3d-map-legend__item">
                <span className="n3d-map-legend__swatch n3d-map-legend__swatch--road" aria-hidden="true" />
                Road
              </li>
            </ul>
          </div>

          <aside className="n3d-map-atlas__side" aria-label="Sector details and travel">
            <section className="n3d-map-atlas__section">
              <h3 className="n3d-map-atlas__section-title">Sectors</h3>
              <ul className="n3d-map-zonelist">
                {vm.zones.map((zone) => {
                  const selected = zone.id === selectedZone?.id
                  return (
                    <li key={zone.id}>
                      <button
                        type="button"
                        className={[
                          'n3d-map-zonelist__row',
                          selected ? 'is-selected' : '',
                          zone.discovered ? '' : 'is-uncharted',
                        ].filter(Boolean).join(' ')}
                        aria-pressed={selected}
                        onClick={() => setPickedZone(zone.id)}
                      >
                        <span
                          className="n3d-map-zonelist__swatch"
                          style={{ backgroundColor: zone.color }}
                          aria-hidden="true"
                        />
                        <span className="n3d-map-zonelist__text">
                          <span className="n3d-map-zonelist__name">
                            {zone.name}
                            {!zone.discovered && <em className="n3d-map-zonelist__lock">Uncharted</em>}
                          </span>
                          <span className="n3d-map-zonelist__meta">
                            {zone.weather.label} · {zone.recoveredCount}/{zone.siteCount} sites
                          </span>
                        </span>
                        <span className="n3d-map-zonelist__chev" aria-hidden="true">›</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>

            {selectedZone && (
              <section className="n3d-map-atlas__section" aria-live="polite">
                <ZoneDetail zone={selectedZone} />
              </section>
            )}

            <section className="n3d-map-atlas__section n3d-map-atlas__travel">
              <h3 className="n3d-map-atlas__section-title">
                Fast travel
                <span className="n3d-map-atlas__section-hint">Tomorrow-night forecast</span>
              </h3>
              {vm.routes.length === 0 ? (
                <p className="n3d-map-atlas__travel-hint">{travelHint}</p>
              ) : (
                <ul className="n3d-map-routelist">
                  {vm.routes.map((route) => (
                    <li key={route.zone}>
                      <button
                        type="button"
                        className="n3d-map-route"
                        onClick={() => onTravel?.(route.zone)}
                        disabled={!onTravel}
                        title={onTravel ? `Travel to ${route.name}` : 'Travel wiring arrives in the next integration pass'}
                      >
                        <span className="n3d-map-route__main">
                          <span className="n3d-map-route__name">{route.name}</span>
                          <span className="n3d-map-route__meta">
                            {route.minutes} min · {route.weatherLabel}
                          </span>
                        </span>
                        <RouteBadges route={route} />
                        <span className="n3d-map-route__go" aria-hidden="true">→</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  )
}
