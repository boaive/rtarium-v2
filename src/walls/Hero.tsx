import { useMemo, useRef, type RefObject } from 'react'
import { useIsCompact } from '../lib/motion'
import { Words } from '../facade/Story'
import { Stage3D, MovingKeyLight } from '../facade/three/Stage3D'
import { createBus, type Shot } from '../facade/three/kit'
import { ScrubRig, mixShot } from '../facade/three/ScrubRig'
import { FollowScroll, useScrollProgress } from '../facade/progress'
import { useLive } from '../facade/unitized/live'
import { HERO_END, HERO_SIP, HERO_TARGET, HeroPanel } from './three/HeroPanel'
import { ScrubFilm } from '../facade/films'

/**
 * The opening, on yellow, laid out as the Façade & Cladding and Advanced Flooring overviews open (fco-hero): the page's
 * name and what the panels are, top left; the line, a step down, bottom left; "Scroll" bottom right; one panel lying on its long edge on the right,
 * turned towards the words, on its own clock: the 30 mm panel with its ferrule inserts and lifting holes; the camera
 * goes in to its far end, where it divides into two 15 mm leaves and takes the EPS core, the 100 mm SIP panel; the
 * camera comes back out along it; it goes back to 30 mm. The panel speaks for itself: no labels on it.
 */

/** the panel reports its phases for labels; the opening has none */
const noPhase = () => {}

/** the whole panel, as the scroll leaves it and as it ends; and the camera in on its far end */
export function shots(compact: boolean): [Shot, Shot, Shot] {
  return compact
    ? [
        // (a phone: the SIP panel whole, floating, the whole of it in the screen between the words, as the other openings)
        // (framed as the Façade overview's opening on a phone: low, turned, in the screen's middle, clear of the words)
        { target: HERO_TARGET, dist: 11.8, azim: 56, elev: 10, frame: [0.5, 0.48] },
        { target: HERO_TARGET, dist: 11.0, azim: 62, elev: 20, frame: [0.5, 0.4] },
        { target: HERO_END, dist: 2.6, azim: 80, elev: 18, frame: [0.6, 0.5] },
      ]
    : [
        // (every opening's place and size: see the Façade overview's heroShots)
        { target: HERO_TARGET, dist: 8.06, azim: 44, elev: 27, frame: [0.637, 0.53] },
        { target: HERO_TARGET, dist: 7.37, azim: 52, elev: 33, frame: [0.637, 0.48] },
        // (in on the far end, the panel still kept to the same place and height)
        { target: HERO_END, dist: 4.39, azim: 76, elev: 16, frame: [0.718, 0.647] },
      ]
}

export function Hero({ sectionRef }: { sectionRef: RefObject<HTMLElement | null> }) {
  const compact = useIsCompact()
  const [progress] = useScrollProgress(sectionRef, 1, 'height')
  const bus = useMemo(createBus, [])
  const [s0, s1, s2] = useMemo(() => shots(compact), [compact])
  /** how far the camera is in on the far end: set by the panel's own clock, read by the camera each frame */
  const zoom = useRef(0)
  const shotAt = useMemo(() => (p: number) => mixShot(mixShot(s0, s1, p), s2, zoom.current), [s0, s1, s2])
  const live = useLive(sectionRef)

  return (
    <section ref={sectionRef} className="fco-hero wp-hero on-yellow" aria-labelledby="wp-title">
      <div className="fco-hero__stage">
        <Stage3D shadows keyLight={false} fallback={compact ? <ScrubFilm name="wp-hero" section={sectionRef} open={0} frames={49} /> : <img className="fco-still" src="/img/shoot/load-hang.webp" alt="" />}>
          <ScrubRig progress={progress} shotAt={shotAt} sway={1.5} live={live} aspect={compact ? 0.56 : 1.6} />
          <MovingKeyLight focus={HERO_TARGET} reach={3.2} offset={[-4, 9, 6]} />
          <HeroPanel bus={bus} live={live} onPhase={noPhase} zoom={zoom} hold={compact ? HERO_SIP : undefined} />
          <FollowScroll progress={progress} />
        </Stage3D>
      </div>

      <header className="fco-head">
        <h1 id="wp-title" className="fco-head__name">
          Wall Panels
        </h1>
        <p className="fco-head__kind">30 mm solid and 100 mm insulated concrete panels, reinforced with RTARIUM.</p>
      </header>

      <div className="fco-hero__copy">
        <Words as="p" className="fco-mega" lines={compact ? ['Wall panels,', 'insulated and', 'interlocked.'] : ['Wall panels, insulated', 'and interlocked.']} />
      </div>
      <span className="fco-cue" aria-hidden="true">
        Scroll
      </span>
    </section>
  )
}
