import { useEffect, useRef, type ReactNode } from 'react'

/** Usa <dialog>: el navegador se encarga del foco y de la tecla Escape. */
export function Modal({ title, className, onClose, children, extra }: { title: string; className?: string; onClose?: () => void; children: ReactNode; extra?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} className={className} aria-label={title}
      onCancel={e => { e.preventDefault(); onClose?.() }}
      onClick={e => e.target === ref.current && onClose?.()}>
      <div className="sheet">
        <h2>{title}</h2>
        {children}
        {onClose && <button className="plain" onClick={onClose}>Close</button>}
      </div>
      {extra}
    </dialog>
  )
}
