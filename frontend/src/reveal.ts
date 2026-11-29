import { useEffect } from 'react'

/**
 * Fades `.reveal` elements in as they scroll into view, in DOM order (siblings get a small stagger).
 * Watches for elements added later (e.g. after data loads). Re-runs per route.
 */
export function useScrollReveal(routeKey: string) {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible'))
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        let order = 0
        for (const e of entries) {
          const el = e.target as HTMLElement
          // Already scrolled past (e.g. a jump to the footer): show it without animating.
          if (!e.isIntersecting && e.boundingClientRect.bottom < 0) {
            el.classList.add('is-visible')
            io.unobserve(el)
            continue
          }
          if (!e.isIntersecting) continue
          el.style.transitionDelay = `${Math.min(order++, 5) * 70}ms`
          el.classList.add('is-visible')
          io.unobserve(el)
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    )
    const watch = (root: ParentNode) => root.querySelectorAll<HTMLElement>('.reveal:not(.is-visible)').forEach((el) => io.observe(el))
    watch(document)
    const mo = new MutationObserver((muts) => {
      for (const m of muts) m.addedNodes.forEach((n) => n instanceof HTMLElement && (n.matches('.reveal') ? io.observe(n) : watch(n)))
    })
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      mo.disconnect()
    }
  }, [routeKey])
}
