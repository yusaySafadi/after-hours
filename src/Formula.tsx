import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { METHODS_HASH, METHODS_LINK } from './core/methods'

const MARGIN = 8

// A native popover gives Escape, outside tap and focus return for free. It stays invisible until it has been placed beside its button, so it never flashes in a corner. Its text is only in the page while it is open, so a closed one can never be mistaken for the number it explains.
export function Formula({ label, children }: { label: string; children: string }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLSpanElement>(null)

  function place() {
    if (!button.current || !panel.current) return
    const anchor = button.current.getBoundingClientRect()
    const box = panel.current.getBoundingClientRect()
    const left = Math.max(MARGIN, Math.min(anchor.left, window.innerWidth - box.width - MARGIN))
    const below = anchor.bottom + MARGIN
    const top = below + box.height > window.innerHeight - MARGIN ? Math.max(MARGIN, anchor.top - box.height - MARGIN) : below
    panel.current.style.left = `${left}px`
    panel.current.style.top = `${top}px`
    panel.current.dataset.placed = ''
  }

  function closed() {
    if (panel.current) delete panel.current.dataset.placed
    setOpen(false)
  }

  // Its place is worked out once, so a new screen size would leave it where it no longer fits.
  useEffect(() => {
    if (!open) return
    const close = () => panel.current?.hidePopover()
    addEventListener('resize', close)
    return () => removeEventListener('resize', close)
  }, [open])

  return (
    <span className="formula">
      <button ref={button} type="button" className="formula-button" popoverTarget={id} aria-label={`How ${label} is worked out`} />
      <span
        ref={panel}
        id={id}
        popover="auto"
        className="formula-panel"
        onBeforeToggle={(event) => event.newState === 'open' && flushSync(() => setOpen(true))}
        onToggle={(event) => (event.newState === 'open' ? place() : closed())}
      >
        {open && (
          <>
            <span className="formula-text">{children}</span>
            <a href={METHODS_HASH} onClick={() => panel.current?.hidePopover()}>
              {METHODS_LINK}
            </a>
          </>
        )}
      </span>
    </span>
  )
}
