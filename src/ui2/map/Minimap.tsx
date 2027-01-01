/**
 * L18 — Compact sector minimap (~184px). The whole map surface is a real
 * button, so click, Enter and Space all open the atlas; a second explicit
 * expand button lives in the header. The parent owns atlas open state.
 */
import './map.css'
import type { MapViewModel } from './mapViewModel'
import { MapScene } from './MapScene'

export interface MinimapProps {
  vm: MapViewModel
  /** Open the full sector atlas. */
  onOpen: () => void
  className?: string
}

export function Minimap({ vm, onOpen, className }: MinimapProps) {
  const currentZone = vm.zones.find(zone => zone.id === vm.player.zone)
  const zoneName = currentZone?.name ?? 'Sector map'
  const openLabel = `Open sector atlas for ${zoneName}. `
    + `${vm.counts.zonesDiscovered} of ${vm.counts.zonesTotal} sectors charted, `
    + `${vm.counts.sitesRecovered} of ${vm.counts.sitesTotal} sites recovered.`

  const classes = ['n3d-map-minimap', 'n3d-glass', className].filter(Boolean).join(' ')

  return (
    <section className={classes} aria-label="Sector minimap">
      <header className="n3d-map-minimap__head">
        <span className="n3d-map-minimap__title">
          <span className="n3d-map-minimap__title-dot" aria-hidden="true" />
          Sector Map
        </span>
        <span className="n3d-map-minimap__progress" aria-hidden="true">{vm.progress}</span>
        <button
          type="button"
          className="n3d-map-minimap__expand"
          onClick={onOpen}
          aria-label="Open sector atlas"
          aria-haspopup="dialog"
          title="Open sector atlas"
        >
          <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path
              d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </header>

      <button
        type="button"
        className="n3d-map-minimap__stage"
        onClick={onOpen}
        aria-label={openLabel}
        aria-haspopup="dialog"
      >
        <MapScene vm={vm} variant="mini" decorative />
        <span className="n3d-map-compass" aria-hidden="true">
          <span className="n3d-map-compass__n">N</span>
          <span className="n3d-map-compass__needle" />
        </span>
        <span className="n3d-map-minimap__cta" aria-hidden="true">
          Open atlas
          <span className="n3d-map-minimap__cta-arrow">↗</span>
        </span>
      </button>

      <footer className="n3d-map-minimap__foot">
        <span className="n3d-map-minimap__zone" title={zoneName}>{zoneName}</span>
        <span className="n3d-map-minimap__cache">
          <span className="n3d-map-minimap__cache-dot" aria-hidden="true" />
          {vm.counts.sitesRecovered}/{vm.counts.sitesTotal}
        </span>
      </footer>
    </section>
  )
}
