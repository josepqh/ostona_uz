import { useEffect, useState } from 'react'

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Keeps an element mounted while its exit animation plays.
 * `leaving` is true during the exit; put it on the element as `data-leaving` so CSS can play the reverse animation.
 */
export function usePresence(open: boolean, exitMs = 220) {
  const [mounted, setMounted] = useState(open)
  const [leaving, setLeaving] = useState(false)

  if (open && (!mounted || leaving)) {
    setMounted(true)
    setLeaving(false)
  }
  if (!open && mounted && !leaving) setLeaving(true)

  useEffect(() => {
    if (!leaving) return
    const id = window.setTimeout(
      () => {
        setMounted(false)
        setLeaving(false)
      },
      prefersReducedMotion() ? 0 : exitMs,
    )
    return () => window.clearTimeout(id)
  }, [leaving, exitMs])

  return { mounted, leaving }
}
