import { useMemo, type RefObject } from 'react'
import { useIsCompact } from '../../lib/motion'
import { Words } from '../../facade/Story'
import { Stage3D, LabelProjector, Labels, MovingKeyLight, type LabelSpec } from '../../facade/three/Stage3D'
import { createBus, type Shot } from '../../facade/three/kit'
import { HERO_TURN, ScrubRig, mixShot } from '../../facade/three/ScrubRig'
import { FollowScroll, useScrollProgress } from '../../facade/progress'
import { ScrollCue } from '../../components/ScrollCue'
import { useLive } from '../../facade/unitized/live'
import { HERO_TARGET, HeroFloor } from './three/HeroFloor'
import { ScrubFilm } from '../../facade/films'

/**
 * The opening, on yellow, as the Data & AI Centres page opens: the page's name and what it is, large,
 * top left; the line, a step down, bottom left; one piece of a cleanroom's floor low on the right, a
 * process tool drawn on it, RTARIUM labelled where its corner is stepped back.
 */

const LABELS: LabelSpec[] = [{ id: 'h-mesh', anchor: 'sh-mesh', text: 'RTARIUM', dx: -70, dy: -96, delay: 2600 }]

export function shots(compact: boolean): [Shot, Shot] {
  return compact
    ? [
        { target: HERO_TARGET, dist: 19, azim: 32, elev: 26, frame: [0.5, 0.53] },
        { target: HERO_TARGET, dist: 17, azim: 44, elev: 33, frame: [0.5, 0.36] },
      ]
    : [
        // (every opening's place, see the Façade overview's heroShots; a little taller, for the tool on the floor)
        { target: HERO_TARGET, dist: 13.6, azim: 33, elev: 25, frame: [0.664, 0.613] },
        { target: HERO_TARGET, dist: 12.48, azim: 45, elev: 33, frame: [0.664, 0.533] },
      ]
}

export function Hero({ sectionRef }: { sectionRef: RefObject<HTMLElement | null> }) {
  const compact = useIsCompact()
  const [progress] = useScrollProgress(sectionRef, 1, 'height')
  const bus = useMemo(createBus, [])
  const [s0, s1] = useMemo(() => shots(compact), [compact])
  const shotAt = useMemo(() => (p: number) => mixShot(s0, s1, p), [s0, s1])
  const live = useLive(sectionRef)

  return (
    <section ref={sectionRef} className="fu-hero on-yellow" aria-labelledby="fsc-title">
      <div className="fu-hero__stage">
        <Stage3D shadows keyLight={false} fallback={compact ? <ScrubFilm name="sc-hero" section={sectionRef} open={2.5} frames={49} /> : <ScrubFilm name="sc-hero-wide" section={sectionRef} open={2.5} frames={49} />}>
          <ScrubRig progress={progress} shotAt={shotAt} sway={1.5} live={live} aspect={compact ? 0.56 : 1.6} turn={HERO_TURN} />
          <MovingKeyLight focus={HERO_TARGET} reach={2.6} offset={[-4, 7, 5]} />
          <HeroFloor bus={bus} play />
          <FollowScroll progress={progress} />
          <LabelProjector bus={bus} bottom={compact ? 260 : 60} />
        </Stage3D>
        {/* (a phone: no label on the model, as every opening there) */}
        {!compact && <Labels bus={bus} labels={LABELS} shown={LABELS.map((l) => l.id)} />}
      </div>

      <header className="fu-hero__head">
        <h1 id="fsc-title" className="fu-hero__name">
          Semiconductor Plant
        </h1>
        <p className="fu-hero__kind">A 20&nbsp;mm RTARIUM screed on post-tensioned waffle slabs</p>
      </header>

      <div className="fu-hero__foot">
        <Words as="p" className="fu-mega" lines={['Designed for', 'Absolute Precision.']} />
      </div>
      <ScrollCue className="fu-hero__cue" />
    </section>
  )
}
