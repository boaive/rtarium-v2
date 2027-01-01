import { useLayoutEffect, type RefObject } from 'react'

/**
 * A phone's row of cards (`ways__card`): every name takes the room of the row's longest, so the numbers over them and
 * the pictures' feet stand level from card to card (a name of one line stood its number a line lower than the next
 * card's). Measured again when the row's width changes, and once the type is in.
 */
export function useLevelNames(rail: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const r = rail.current
    if (!r) return
    let width = -1
    const level = () => {
      width = r.clientWidth
      r.style.removeProperty('--ways-name-h')
      const tallest = Math.max(0, ...[...r.querySelectorAll<HTMLElement>('.ways__name')].map((n) => n.offsetHeight))
      r.style.setProperty('--ways-name-h', `${tallest}px`)
    }
    level()
    const ro = new ResizeObserver(() => r.clientWidth !== width && level())
    ro.observe(r)
    let live = true
    void document.fonts?.ready.then(() => live && level())
    return () => {
      live = false
      ro.disconnect()
    }
  }, [rail])
}
