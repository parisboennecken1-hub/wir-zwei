import { useEffect, useRef, type ReactNode } from 'react'

/** Sicherheitsabfrage. Schließt auch mit Escape, dann ohne Folgen. */
export function ConfirmDialog(props: {
  title: string
  children: ReactNode
  confirm: string
  busy?: boolean
  disabled?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onClose={props.onClose}
      aria-labelledby="dialog-titel"
      className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-[1.75rem] bg-card p-6 text-ink"
    >
      <h2 id="dialog-titel" className="text-xl">{props.title}</h2>
      <div className="mt-3 space-y-3 text-soft">{props.children}</div>
      <div className="mt-6 space-y-2">
        <button type="button" className="btn-main" disabled={props.busy || props.disabled} onClick={props.onConfirm}>
          {props.busy ? 'Einen Moment …' : props.confirm}
        </button>
        <button type="button" className="btn-quiet" onClick={() => ref.current?.close()}>Lieber nicht</button>
      </div>
    </dialog>
  )
}
