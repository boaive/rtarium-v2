import { useCallback, useEffect, useRef, useState } from 'react'
import { useIsCompact } from '../lib/motion'
import { Stage3D } from '../facade/three/Stage3D'
import { smooth, useScrollProgress, type Progress } from '../facade/progress'
import { useLive } from '../facade/unitized/live'
import { ANCHOR, SiteScene } from './three/SiteScene'
import { Hero, HeroOver } from './Hero'
import { SiteStations, SiteWide, stepAt } from './Site'

/** with no 3D: the panel alone, then the building at the end of each of its steps, one giving way to the next as the bar goes */
const PICTURES = ['alone', 'wide-1', 'wide-2', 'wide-3', 'done']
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

/** how much of the opening's scroll the white takes to open right across the screen */
const WHITE: [number, number] = [0.05, 0.5]

/**
 * The opening and the site as one move (owner, 23 and 24 Dec 2026): on a wide screen one clear stage is pinned over both.
 * The panel the page opens on keeps its place on the screen. As the page is scrolled the white opens out from behind it,
 * to both sides, over the yellow, and the hall comes out of it (SiteScene); the opening's words go up, the site's come up
 * under them. The page is given a longer run there than the screen it leaves (`.wp-open__lead`), so all this is seen.
 *
 * Gone back up to from a site already played, the stage goes clear for a moment half way, as the one gives way to the
 * other, rather than playing it all backwards.
 */
function OpeningWide() {
  const lead = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const white = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const under = useRef<HTMLDivElement>(null)
  const [open] = useScrollProgress(lead, 1, 'height')
  const [t, setT] = useState<Progress | null>(null)
  const onPlay = useCallback((p: Progress) => setT(p), [])
  const live = useLive(box)

  useEffect(() => {
    const spread = () => {
      const k = smooth(...WHITE, open.value)
      if (white.current) white.current.style.transform = `scaleX(${k.toFixed(4)})`
      // (the header takes its ground from this, as the white passes under it: WallPanels.tsx)
      if (lead.current) lead.current.dataset.ground = k > 0.4 ? 'light' : 'yellow'
    }
    spread()
    open.listeners.add(spread)
    return () => void open.listeners.delete(spread)
  }, [open])

  useEffect(() => {
    if (!t) return
    const clear = () => {
      const h = open.value
      const k = t.value > 0.02 && h < 0.999 ? Math.min(1, Math.abs(h - 0.5) * 3.2) : 1
      if (stage.current) stage.current.style.opacity = k > 0.995 ? '' : k.toFixed(3)
      under.current?.classList.toggle('is-on', h > 0.999 && t.value > 0.045)
    }
    clear()
    open.listeners.add(clear)
    t.listeners.add(clear)
    return () => {
      open.listeners.delete(clear)
      t.listeners.delete(clear)
    }
  }, [open, t])

  return (
    <div ref={box} className="wp-open">
      <div ref={lead} className="fu wp-open__lead on-yellow" data-ground="yellow">
        <HeroOver />
      </div>
      <div className="fu" data-ground="light">
        <SiteWide onPlay={onPlay} />
      </div>
      <div className="wp-open__run" aria-hidden="true">
        <div className="wp-open__pin">
          <div ref={white} className="wp-open__white" style={{ transformOrigin: `${ANCHOR[0] * 100}% 50%` }} />
          <div ref={stage} className="wp-open__stage">
            <Stage3D shadows keyLight={false} fallback={<Pictures open={open} t={t} />}>
              {t && <SiteScene t={t} open={open} live={live} />}
            </Stage3D>
            <div ref={under} className="wp-open__under" />
          </div>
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
