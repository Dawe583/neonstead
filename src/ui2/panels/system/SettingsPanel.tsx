import { useCallback, useId, useRef, useState } from 'react'
import type { ChangeEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { bindingLabel, inputActions, normalizeKeyEvent } from '../../../systems/input'
import type { InputAction } from '../../../systems/input'
import { loadSettings, storeSettings } from '../../../systems/settings'
import type { Settings } from '../../../systems/settings'
import { Button, IconButton, Modal, cx } from '../../menus/controls'
import { ACTION_LABELS } from '../../menus/inputLabels'
import type { SystemAudioBridge } from './audioBridge'
import {
  HUD_SCALE_CHOICES,
  MOTION_CHOICES,
  QUALITY_CHOICES,
  captureBinding,
  isMuted,
  motionToUi,
  normalizeSettings,
  resetBindings,
  volumeToSlider,
  withChannelVolume,
  withHudScale,
  withMotionUi,
  withMuted,
  withQuality,
} from './settingsViewModel'
import './system.css'

export interface SettingsPanelProps {
  onClose: () => void
  /** Optional live audio bridge (0..1 channels); use createAudioBridge(gameAudio). */
  audio?: SystemAudioBridge
  /** Called after every persisted change with the full next Settings. */
  onSettingsChange?: (settings: Settings) => void
}

type Notice = { text: string; tone: 'ok' | 'warn' } | null

interface VolumeRowProps {
  label: string
  value100: number
  onChange: (value01: number) => void
}

function VolumeRow({ label, value100, onChange }: VolumeRowProps) {
  const id = useId()
  return (
    <div className="n3d-s-field">
      <div className="n3d-s-field__row">
        <label className="n3d-s-field__label" htmlFor={id}>
          {label}
        </label>
        <span className="n3d-s-field__value" aria-hidden="true">
          {Math.round(value100)}%
        </span>
      </div>
      <input
        id={id}
        className="n3d-s-range"
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={volumeToSlider(value100)}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(Number(event.target.value))}
        aria-label={label}
      />
    </div>
  )
}

export function SettingsPanel({ onClose, audio, onSettingsChange }: SettingsPanelProps) {
  const [settings, setSettings] = useState<Settings>(() => normalizeSettings(loadSettings()))
  const [capturing, setCapturing] = useState<InputAction | null>(null)
  const [notice, setNotice] = useState<Notice>(null)

  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const audioRef = useRef(audio)
  audioRef.current = audio
  const changeRef = useRef(onSettingsChange)
  changeRef.current = onSettingsChange
  // Remembers the audible master level so mute can restore it in-session.
  const previousMaster = useRef<number>(settings.volume > 0 ? settings.volume : 80)

  const commit = useCallback((next: Settings) => {
    settingsRef.current = next
    setSettings(next)
    // Persist immediately on every change (the system writer also refreshes
    // its in-memory cache and tolerates blocked storage).
    storeSettings(next)
    changeRef.current?.(next)
  }, [])

  const flash = useCallback((text: string, tone: 'ok' | 'warn' = 'ok') => {
    setNotice({ text, tone })
  }, [])

  const handleVolume = useCallback(
    (channel: 'master' | 'music' | 'sfx', value01: number) => {
      const next = withChannelVolume(settingsRef.current, channel, value01)
      commit(next)
      const bridge = audioRef.current
      if (bridge) {
        if (channel === 'master') bridge.setMaster(value01)
        else if (channel === 'music') bridge.setMusic(value01)
        else bridge.setSfx(value01)
      }
    },
    [commit],
  )

  const handleMuteToggle = useCallback(() => {
    const current = settingsRef.current
    if (isMuted(current)) {
      const restore = previousMaster.current > 0 ? previousMaster.current : 80
      const next = withMuted(current, false, restore)
      commit(next)
      audioRef.current?.setMaster(restore / 100)
    } else {
      if (current.volume > 0) previousMaster.current = current.volume
      const next = withMuted(current, true)
      commit(next)
      audioRef.current?.setMaster(0)
    }
  }, [commit])

  const handleCaptureKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!capturing) return
    // While capturing, this key belongs to the binding, not the modal/traps.
    event.preventDefault()
    event.stopPropagation()

    if (event.key === 'Escape') {
      setCapturing(null)
      return
    }
    const nativeKey = normalizeKeyEvent(event.nativeEvent)
    const fallbackKey = event.key.length === 1 ? event.key : undefined
    const result = captureBinding(settingsRef.current.bindings, capturing, nativeKey ?? fallbackKey)

    if (!result.ok) {
      if (result.reason === 'invalid') {
        flash('Unsupported key. Use a letter, number, arrow, Space, Enter, Tab or modifier key.', 'warn')
      }
      setCapturing(null)
      return
    }

    const next: Settings = { ...settingsRef.current, bindings: result.bindings }
    commit(next)
    if (result.conflict && result.displacedKey) {
      flash(
        `${ACTION_LABELS[result.conflict]} was using ${bindingLabel(result.key)}; it moved to ${bindingLabel(result.displacedKey)}.`,
      )
    } else {
      flash(`${ACTION_LABELS[capturing]} bound to ${bindingLabel(result.key)}.`)
    }
    setCapturing(null)
  }

  const handleResetBindings = () => {
    commit(resetBindings(settingsRef.current))
    setCapturing(null)
    flash('Bindings reset to defaults.')
  }

  const muted = isMuted(settings)

  return (
    <Modal onClose={onClose} labelledBy="n3d-s-settings-title" dialogClassName="n3d-s-settings">
      <header className="n3d-s-head">
        <div>
          <p className="n3d-s-kicker">✦ PC Settings</p>
          <h2 id="n3d-s-settings-title" className="n3d-s-title">
            Settings
          </h2>
        </div>
        <IconButton label="Close settings" onClick={onClose}>
          ✕
        </IconButton>
      </header>

      <div className="n3d-s-scroll" onKeyDown={handleCaptureKeyDown}>
        <div className="n3d-s-col">
          <section className="n3d-s-group" aria-labelledby="n3d-s-audio-title">
            <h3 id="n3d-s-audio-title" className="n3d-s-group__title">
              Audio
            </h3>
            <VolumeRow label="Master volume" value100={settings.volume} onChange={v => handleVolume('master', v)} />
            <VolumeRow label="Music mix" value100={settings.musicVolume} onChange={v => handleVolume('music', v)} />
            <VolumeRow label="Effects mix" value100={settings.effectsVolume} onChange={v => handleVolume('sfx', v)} />
            <label className="n3d-s-check">
              <input type="checkbox" checked={muted} onChange={handleMuteToggle} />
              <span>Mute all sound</span>
            </label>
          </section>

          <section className="n3d-s-group" aria-labelledby="n3d-s-display-title">
            <h3 id="n3d-s-display-title" className="n3d-s-group__title">
              Display &amp; motion
            </h3>

            <div className="n3d-s-field">
              <span className="n3d-s-field__label" id="n3d-s-scale-label">
                HUD scale
              </span>
              <div className="n3d-s-segment" role="radiogroup" aria-labelledby="n3d-s-scale-label">
                {HUD_SCALE_CHOICES.map(choice => (
                  <button
                    key={choice.value}
                    type="button"
                    role="radio"
                    aria-checked={settings.hudScale === choice.value}
                    className={cx('n3d-s-segment__btn', settings.hudScale === choice.value && 'is-active')}
                    onClick={() => commit(withHudScale(settings, choice.value))}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="n3d-s-field">
              <label className="n3d-s-field__label" htmlFor="n3d-s-quality">
                Render quality
              </label>
              <select
                id="n3d-s-quality"
                className="n3d-s-select"
                value={settings.quality}
                onChange={event => commit(withQuality(settings, event.target.value as Settings['quality']))}
              >
                {QUALITY_CHOICES.map(choice => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label} — {choice.hint}
                  </option>
                ))}
              </select>
            </div>

            <div className="n3d-s-field">
              <label className="n3d-s-field__label" htmlFor="n3d-s-motion">
                Reduced motion
              </label>
              <select
                id="n3d-s-motion"
                className="n3d-s-select"
                value={motionToUi(settings.motion)}
                onChange={event => commit(withMotionUi(settings, event.target.value))}
              >
                {MOTION_CHOICES.map(choice => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </div>
          </section>
        </div>

        <section className="n3d-s-group n3d-s-group--bindings" aria-labelledby="n3d-s-bindings-title">
          <h3 id="n3d-s-bindings-title" className="n3d-s-group__title">
            Keyboard bindings
          </h3>
          <p className="n3d-s-hint">
            Select a binding, then press a letter, number, arrow, Space, Enter, Tab or modifier. Duplicates
            move automatically; Esc cancels.
          </p>
          <ul className="n3d-s-bindings">
            {inputActions.map(action => {
              const isCapturing = capturing === action
              return (
                <li key={action} className="n3d-s-binding">
                  <span className="n3d-s-binding__label" id={`n3d-s-binding-label-${action}`}>
                    {ACTION_LABELS[action]}
                  </span>
                  <button
                    type="button"
                    className={cx('n3d-s-binding__key', isCapturing && 'is-capturing')}
                    aria-pressed={isCapturing}
                    aria-labelledby={`n3d-s-binding-label-${action} n3d-s-binding-value-${action}`}
                    onClick={() => {
                      setCapturing(isCapturing ? null : action)
                      setNotice(null)
                    }}
                  >
                    <span id={`n3d-s-binding-value-${action}`}>
                      {isCapturing ? 'Press a key…' : bindingLabel(settings.bindings[action])}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <Button variant="ghost" size="sm" onClick={handleResetBindings}>
            Reset bindings to defaults
          </Button>
        </section>
      </div>

      <footer className="n3d-s-foot">
        <p
          role="status"
          aria-live="polite"
          className={cx('n3d-s-notice', notice?.tone === 'warn' && 'is-warn')}
        >
          {notice?.text ?? 'Changes save automatically to this browser.'}
        </p>
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </footer>
    </Modal>
  )
}
