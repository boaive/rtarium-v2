import { useMemo, useRef, type RefObject } from 'react'
import { useIsCompact } from '../lib/motion'
import { Words } from '../facade/Story'
import { Stage3D, MovingKeyLight } from '../facade/three/Stage3D'
import type { Shot } from '../facade/three/kit'
import { ScrubRig, mixShot } from '../facade/three/ScrubRig'
import { FollowScroll, useScrollProgress } from '../facade/progress'
import { useLive } from '../facade/unitized/live'
import { STAND_TARGET, StandingPanel } from './three/StandingPanel'
import { WALLS } from './content'

/**
 * The opening, on yellow, laid out as the Façade & Cladding and Advanced Flooring overviews open (fco-hero): the page's
 * name and what the panel is, top left; the line, a step down, bottom left; "Scroll" bottom right; on the right one
 * insulated curtain wall, upright (owner, 21 Dec 2026), its fluted skin turned towards the words, its skins standing off
 * its concrete core and closing again. On a wide screen the panel is the first of the building that grows out of it as the
 * page goes on: one stage carries both (Opening.tsx), and this is the words over it. A phone has it in a canvas of its own.
 */

/** a phone's: the whole panel, as the scroll leaves it and as it ends */
const SHOTS: [Shot, Shot] = [
  { target: STAND_TARGET, dist: 13.4, azim: 40, elev: 12, frame: [0.5, 0.555] },
  { target: STAND_TARGET, dist: 12.6, azim: 52, elev: 20, frame: [0.5, 0.46] },
]

function HeroWords() {
  return (
    <>
      <header className="fco-head">
        <h1 id="wp-title" className="fco-head__name">
          {WALLS.title}
        </h1>
        <p className="fco-head__kind">{WALLS.kind}</p>
      </header>
      <div className="fco-hero__copy">
        <Words as="p" className="fco-mega" lines={[WALLS.mega]} />
      </div>
      <span className="fco-cue" aria-hidden="true">
        Scroll
      </span>
    </>
  )
}

/** the words alone, over the stage the page's opening shares with its first section (a wide screen) */
export function HeroOver({ sectionRef }: { sectionRef: RefObject<HTMLElement | null> }) {
  return (
    <section ref={sectionRef} className="fco-hero wp-hero wp-hero--over on-yellow" aria-labelledby="wp-title">
      <HeroWords />
    </section>
  )
}

/** a phone's opening */
export function Hero() {
  const compact = useIsCompact()
  const section = useRef<HTMLElement>(null)
  const [progress] = useScrollProgress(section, 1, 'height')
  const shotAt = useMemo(() => (p: number) => mixShot(SHOTS[0], SHOTS[1], p), [])
  const live = useLive(section)
  return (
    <section ref={section} className="fco-hero wp-hero on-yellow" aria-labelledby="wp-title">
      <div className="fco-hero__stage">
        <Stage3D shadows keyLight={false} fallback={<img className="wp-hero__still" src="/img/walls/panel-upright.webp" alt="" />}>
          <ScrubRig progress={progress} shotAt={shotAt} sway={5} live={live} aspect={compact ? 0.56 : 1.6} low={compact ? 0.05 : 0} back={compact ? 0.18 : 0} />
          <MovingKeyLight focus={STAND_TARGET} reach={3.4} offset={[-5, 9, 7]} />
          <StandingPanel live={live} />
          <FollowScroll progress={progress} />
        </Stage3D>
      </div>
      <HeroWords />
    </section>
  )
}
