import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
  TOUCH_DEFAULTS,
  clampToCircle,
  clearActivePointer,
  claimActivePointer,
  createActivePointer,
  isActivePointer,
  joystickVector,
  releaseActivePointer,
  zeroVector,
  type Point,
} from './joystick';
import './touch.css';

export interface TouchControlsProps {
  /** Normalized screen-space movement vector (+x right, +y up); zero on release. */
  onMove(x: number, y: number): void;
  /** Primary interaction button (keyboard equivalent: E). */
  onInteract(): void;
  /** Jump button (keyboard equivalent: Space). */
  onJump(): void;
  /** Disable all touch input and release the joystick. Defaults to true. */
  enabled?: boolean;
  /** Show controls even when no coarse pointer/touch is detected (QA / kiosk). */
  forceVisible?: boolean;
}

function coarsePointerDetected(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { maxTouchPoints?: number };
  if (typeof nav?.maxTouchPoints === 'number' && nav.maxTouchPoints > 0) return true;
  try {
    const mq = window.matchMedia?.('(pointer: coarse)');
    if (mq?.matches) return true;
    return window.matchMedia?.('(any-pointer: coarse)')?.matches ?? false;
  } catch {
    return false;
  }
}

/** jsdom/synthetic pointers can lack an active capture target; ignore that. */
function capturePointer(e: ReactPointerEvent<HTMLElement>): void {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    /* synthetic pointer or capture already lost */
  }
}

/**
 * Left translucent virtual joystick + right Interact/Jump action buttons.
 *
 * Mount as a direct child of `.n3d-app` alongside HUD/overlays. The root is
 * `pointer-events: none`; only the pad and the two buttons accept pointers, so
 * HUD controls, minimap/dock and modal overlays remain clickable.
 */
export function TouchControls({
  onMove,
  onInteract,
  onJump,
  enabled = true,
  forceVisible = false,
}: TouchControlsProps) {
  const [coarse, setCoarse] = useState(coarsePointerDetected);
  const [active, setActive] = useState(false);
  const [knob, setKnob] = useState<Point>(zeroVector);
  const padRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef(createActivePointer());
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  // Hybrid devices may only report a touch once the user actually touches.
  useEffect(() => {
    if (coarse) return;
    const onFirstTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch') setCoarse(true);
    };
    const mq = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)')
      : null;
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setCoarse(true);
    };
    window.addEventListener('pointerdown', onFirstTouch, { passive: true });
    mq?.addEventListener?.('change', onChange);
    return () => {
      window.removeEventListener('pointerdown', onFirstTouch);
      mq?.removeEventListener?.('change', onChange);
    };
  }, [coarse]);

  const isEnabled = enabled !== false;
  const visible = isEnabled && (forceVisible || coarse);

  // Release cleanly whenever hidden/disabled or unmounted.
  useEffect(() => {
    if (visible) return;
    const had = activeRef.current.pointerId !== null;
    clearActivePointer(activeRef.current);
    setActive(false);
    setKnob(zeroVector());
    if (had) onMoveRef.current(0, 0);
  }, [visible]);

  useEffect(() => () => {
    if (activeRef.current.pointerId !== null) onMoveRef.current(0, 0);
    clearActivePointer(activeRef.current);
  }, []);

  const padCenter = useCallback((): Point => {
    const rect = padRef.current?.getBoundingClientRect();
    const r = TOUCH_DEFAULTS.maxRadius;
    if (!rect) return { x: r, y: r };
    return {
      x: rect.width > 0 ? rect.left + rect.width / 2 : rect.left + r,
      y: rect.height > 0 ? rect.top + rect.height / 2 : rect.top + r,
    };
  }, []);

  const emitVector = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const center = padCenter();
    const current = { x: e.clientX, y: e.clientY };
    setKnob(clampToCircle(current.x - center.x, center.y - current.y, TOUCH_DEFAULTS.maxRadius));
    const v = joystickVector(center, current);
    onMoveRef.current(v.x, v.y);
  }, [padCenter]);

  const handleDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isEnabled || !claimActivePointer(activeRef.current, e.pointerId)) return;
    e.preventDefault();
    capturePointer(e);
    setActive(true);
    emitVector(e);
  }, [emitVector, isEnabled]);

  const handleMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isEnabled || !isActivePointer(activeRef.current, e.pointerId)) return;
    e.preventDefault();
    emitVector(e);
  }, [emitVector, isEnabled]);

  const handleRelease = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!releaseActivePointer(activeRef.current, e.pointerId)) return;
    e.preventDefault();
    setActive(false);
    setKnob(zeroVector());
    onMoveRef.current(0, 0);
  }, [isEnabled]);

  const actionDown = useCallback((cb: () => void) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!isEnabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    cb();
  }, [isEnabled]);

  // Keyboard/assistive activation produces a click with detail === 0; pointer
  // activation is already handled on pointerdown, so avoid firing twice.
  const actionClick = useCallback((cb: () => void) => (e: { detail: number }) => {
    if (isEnabled && e.detail === 0) cb();
  }, [isEnabled]);

  if (!visible) return null;

  const knobStyle: CSSProperties = {
    transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
  };

  return (
    <div className="n3d-touch-controls" data-touch-controls data-enabled="true">
      <div
        ref={padRef}
        className="n3d-touch-joystick"
        role="group"
        aria-label="Movement joystick"
        data-active={active ? 'true' : 'false'}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleRelease}
        onPointerCancel={handleRelease}
        onLostPointerCapture={handleRelease}
      >
        <span className="n3d-touch-joystick__ring" aria-hidden="true" />
        <span className="n3d-touch-joystick__knob" aria-hidden="true" style={knobStyle} />
      </div>

      <div className="n3d-touch-actions" role="group" aria-label="Touch actions">
        <button
          type="button"
          className="n3d-touch-btn n3d-touch-btn--interact"
          aria-label="Interact (E)"
          onPointerDown={actionDown(onInteract)}
          onClick={actionClick(onInteract)}
        >
          <span className="n3d-touch-btn__label" aria-hidden="true">E</span>
        </button>
        <button
          type="button"
          className="n3d-touch-btn n3d-touch-btn--jump"
          aria-label="Jump (Space)"
          onPointerDown={actionDown(onJump)}
          onClick={actionClick(onJump)}
        >
          <span className="n3d-touch-btn__label" aria-hidden="true">↑</span>
        </button>
      </div>
    </div>
  );
}
