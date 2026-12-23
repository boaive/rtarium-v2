import { useCallback, useEffect, useRef, useState } from 'react'
import { useIsCompact } from '../lib/motion'
import { Stage3D } from '../facade/three/Stage3D'
import { useScrollProgress, type Progress } from '../facade/progress'
import { useLive } from '../facade/unitized/live'
import { SiteScene } from './three/SiteScene'
import { Hero, HeroOver } from './Hero'
import { SiteStations, SiteWide, stepAt } from './Site'

/** with no 3D: the panel alone, then the building at the end of each of its steps, one giving way to the next as the bar goes */
const PICTURES = ['alone', 'wide-1', 'wide-2', 'wide-3', 'wide-4', 'wide-5', 'done']
function Pictures({ open, t }: { open: Progress; t: Progress | null }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const show = () => {
      const k = open.value < 0.6 ? 0 : 1 + stepAt(t?.value ?? 0)
      ;[...(box.current?.children ?? [])].forEach((el, i) => ((el as HTMLElement).style.opacity = i === k ? '1' : '0'))
    }
    show()
    open.listeners.add(show)
    t?.listeners.add(show)
    return () => {
      open.listeners.delete(show)
      t?.listeners.delete(show)
    }
  }, [open, t])
  return (
    <div ref={box} className="wp-open__stills">
      {PICTURES.map((k, i) => (
        <img key={k} src={`/img/walls/site-${k}.webp`} alt="" loading={i ? 'lazy' : undefined} />
      ))}
    </div>
  )
}

/**
 * The opening and the site as one move (owner, 23 Dec 2026: the animations stitched together): on a wide screen one clear
 * stage is pinned over both. The page's grounds, yellow and then warm white, go up behind it, while the panel the page
 * opens on keeps its place, closes, and is the one the crane lifts onto the building drawn behind it (SiteScene).
 *
 * Gone back up to from a site already played, the stage goes clear for a moment half way, as the one gives way to the
 * other, rather than playing it all backwards.
 */
function OpeningWide() {
  const hero = useRef<HTMLElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [open] = useScrollProgress(hero, 1, 'height')
  const [t, setT] = useState<Progress | null>(null)
  const onPlay = useCallback((p: Progress) => setT(p), [])
  const live = useLive(box)

  useEffect(() => {
    if (!t) return
    const clear = () => {
      const h = open.value
      const k = t.value > 0.02 && h < 0.999 ? Math.min(1, Math.abs(h - 0.5) * 3.2) : 1
      if (stage.current) stage.current.style.opacity = k > 0.995 ? '' : k.toFixed(3)
    }
    clear()
    open.listeners.add(clear)
    return () => void open.listeners.delete(clear)
  }, [open, t])

  return (
    <div ref={box} className="wp-open">
      <div className="fu" data-ground="yellow">
        <HeroOver sectionRef={hero} />
      </div>
      <div className="fu" data-ground="light">
        <SiteWide onPlay={onPlay} />
      </div>
      <div className="wp-open__run" aria-hidden="true">
        <div ref={stage} className="wp-open__pin">
          <Stage3D shadows keyLight={false} fallback={<Pictures open={open} t={t} />}>
            {t && <SiteScene t={t} open={open} live={live} />}
          </Stage3D>
        </div>
      </div>
    </div>
  )
}

export function Opening() {
  return useIsCompact() ? (
    <>
      <div className="fu" data-ground="yellow">
        <Hero />
      </div>
      <div className="fu" data-ground="light">
        <SiteStations />
      </div>
    </>
  ) : (
    <OpeningWide />
  )
}
