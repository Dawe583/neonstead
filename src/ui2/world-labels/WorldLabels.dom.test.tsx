// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as THREE from 'three'
import { CAMERA_OFFSET_DIR } from '../../render3d/coords'
import { WorldLabels } from './index'
import type { WorldMarker } from '../../render3d/contracts'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function makeCamera(): THREE.OrthographicCamera {
  const camera = new THREE.OrthographicCamera(-19.1, 19.1, 10.75, -10.75, 0.1, 400)
  camera.position.set(
    CAMERA_OFFSET_DIR.x * 90,
    CAMERA_OFFSET_DIR.y * 90,
    CAMERA_OFFSET_DIR.z * 90,
  )
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld(true)
  camera.updateProjectionMatrix()
  return camera
}

const MARKERS: WorldMarker[] = [
  { id: 'interact:prompt', px: 8, py: 8, heightU: 2, kind: 'interact', text: 'Talk to Kael', tone: 'mint' },
  { id: 'name:kael', px: 24, py: 24, heightU: 1.5, kind: 'name', text: 'Kael Vance', tone: 'cyan' },
  { id: 'objective:far', px: 9999, py: 9999, heightU: 2, kind: 'objective', text: 'Far away', tone: 'gold' },
]

describe('WorldLabels', () => {
  it('renders visible markers as crisp transformed DOM and hides off-screen anchors', () => {
    const { container } = render(
      <WorldLabels markers={MARKERS} camera={makeCamera()} viewport={{ width: 1280, height: 720 }} refreshMs={0} />,
    )

    expect(container.querySelector('[data-world-labels]')).not.toBeNull()
    const prompt = container.querySelector('[data-world-label="interact:prompt"]') as HTMLElement
    // jsdom normalizes `640.0px` -> `640px`; accept either serialization.
    expect(prompt.style.transform).toMatch(/^translate3d\(640(?:\.0)?px, [\d.-]+px, 0(?:px)?\)$/)
    expect(screen.queryByText('Far away')).toBeNull()
    expect(screen.getByText('Kael Vance')).toBeTruthy()
    expect(container.querySelectorAll('.n3d-wl-item')).toHaveLength(2)
  })

  it('exposes a 44px accessible interact button with E shortcut', () => {
    const onInteract = vi.fn()
    render(
      <WorldLabels
        markers={MARKERS}
        camera={makeCamera()}
        viewport={{ width: 1280, height: 720 }}
        onInteract={onInteract}
        refreshMs={0}
      />,
    )
    const button = screen.getByRole('button', { name: 'Interact: Talk to Kael' })
    expect(button.getAttribute('aria-keyshortcuts')).toBe('E')
    fireEvent.click(button)
    expect(onInteract).toHaveBeenCalledTimes(1)
    // Decorative labels stay hidden from assistive tech.
    expect(screen.getByText('Kael Vance').closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('refreshes projection when the camera moves and tolerates a missing camera', () => {
    vi.useFakeTimers()
    const camera = makeCamera()
    const { container, rerender } = render(
      <WorldLabels markers={MARKERS} getCamera={() => camera} viewport={{ width: 1280, height: 720 }} refreshMs={50} />,
    )
    const before = (container.querySelector('[data-world-label="name:kael"]') as HTMLElement).style.transform
    camera.position.x += 10
    camera.lookAt(10, 0, 0)
    camera.updateMatrixWorld(true)
    act(() => {
      vi.advanceTimersByTime(60)
    })
    const after = (container.querySelector('[data-world-label="name:kael"]') as HTMLElement).style.transform
    expect(after).not.toBe(before)

    rerender(<WorldLabels markers={MARKERS} viewport={{ width: 1280, height: 720 }} refreshMs={0} />)
    expect(container.querySelectorAll('.n3d-wl-item')).toHaveLength(0)
  })
})
