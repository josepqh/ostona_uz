import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { usePresence } from '../motion'

export type SelectOption<V extends string> = { value: V; label: string }

type Props<V extends string> = {
  value: V
  options: ReadonlyArray<SelectOption<V>>
  onChange: (value: V) => void
  /** Visible label rendered before the value inside the trigger, e.g. "Sort by:". */
  label: string
  align?: 'left' | 'right'
}

/**
 * Styled single-select following the WAI-ARIA listbox pattern:
 * the trigger opens a listbox that takes focus and tracks the active option via aria-activedescendant.
 */
export function Select<V extends string>({ value, options, onChange, label, align = 'right' }: Props<V>) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const { mounted, leaving } = usePresence(open, 160)
  const boxRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const typed = useRef({ text: '', at: 0 })

  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value))
  const current = options[selectedIndex]

  const show = (index = selectedIndex) => {
    setActive(index)
    setOpen(true)
  }
  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) btnRef.current?.focus()
  }
  const choose = (index: number) => {
    const o = options[index]
    close()
    if (o && o.value !== value) onChange(o.value)
  }

  useEffect(() => {
    if (!open) return
    listRef.current?.focus()
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  useEffect(() => {
    if (open) document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active, id])

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      show()
    }
  }

  const onListKey = (e: React.KeyboardEvent) => {
    const n = options.length
    if (e.key === 'ArrowDown') setActive((i) => Math.min(n - 1, i + 1))
    else if (e.key === 'ArrowUp') setActive((i) => Math.max(0, i - 1))
    else if (e.key === 'Home') setActive(0)
    else if (e.key === 'End') setActive(n - 1)
    else if (e.key === 'Enter' || e.key === ' ') choose(active)
    else if (e.key === 'Escape') close()
    else if (e.key === 'Tab') close(false)
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      // Typeahead: jump to the first option starting with the typed letters.
      const now = Date.now()
      const text = (now - typed.current.at < 600 ? typed.current.text : '') + e.key.toLowerCase()
      typed.current = { text, at: now }
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(text))
      if (hit >= 0) setActive(hit)
    } else return
    if (e.key !== 'Tab') e.preventDefault()
  }

  return (
    <div ref={boxRef} className="relative text-sm">
      <button
        ref={btnRef}
        type="button"
        id={`${id}-btn`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={onTriggerKey}
        className="press group inline-flex min-h-11 items-center gap-2 border border-transparent pr-1 pl-0 transition-colors hover:text-fg aria-expanded:text-fg"
      >
        <span className="text-fg-muted">{label}</span>
        <span className="font-medium text-fg">{current?.label}</span>
        <ChevronDown
          className="size-4 text-fg-muted transition-transform duration-200 group-aria-expanded:rotate-180"
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </button>
      {mounted ? (
        <ul
          ref={listRef}
          id={`${id}-list`}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={`${id}-btn`}
          aria-activedescendant={`${id}-opt-${active}`}
          onKeyDown={onListKey}
          data-leaving={leaving || undefined}
          className={`anim-pop absolute top-full z-40 mt-1 max-h-72 min-w-56 overflow-auto border border-border bg-bg py-1 text-fg shadow-xl focus:outline-none ${
            align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'
          }`}
        >
          {options.map((o, i) => {
            const selected = o.value === value
            return (
              <li
                key={o.value}
                id={`${id}-opt-${i}`}
                role="option"
                aria-selected={selected}
                onPointerMove={() => setActive(i)}
                onClick={() => choose(i)}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-6 px-4 transition-colors ${
                  i === active ? 'bg-surface-muted' : ''
                } ${selected ? 'font-medium' : 'text-fg-muted'}`}
              >
                <span className={selected ? 'text-fg' : ''}>{o.label}</span>
                {selected ? <Check className="size-4 shrink-0 text-olive" strokeWidth={1.75} aria-hidden="true" /> : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
