export interface ToastProps {
  toast: string | null | undefined
}

/** Transient status line, centered above the bottom stack. */
export function Toast({ toast }: ToastProps) {
  if (!toast) return null
  return (
    <div className="n3d-toast n3d-h-toast" role="status" aria-live="polite" data-hud-toast>
      {toast}
    </div>
  )
}
