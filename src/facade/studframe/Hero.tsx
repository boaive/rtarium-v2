import { useMemo, useRef, type RefObject } from 'react'
import { useIsCompact } from '../../lib/motion'
import { Words } from '../Story'
import { Stage3D, LabelProjector, Labels, type LabelSpec } from '../three/Stage3D'
import { createBus, type Shot } from '../three/kit'
import { HERO_TURN, ScrubRig, mixShot } from '../three/ScrubRig'
import { FollowScroll, useScrollProgress } from '../progress'
import { ScrollCue } from '../../components/ScrollCue'
import { HERO_FOCUS, HERO_TARGET, HeroCornice } from '../three/stud/HeroCornice'
import { useLive } from '../unitized/live'
import { ScrubFilm } from '../films'

/**
 * The opening, on yellow, in the other system pages' arrangement: the page's name and what it is,
 * large, top left; the line, a step down, bottom left; one cornice element low on the right in a hard
 * midday sun, a window cut back to RTARIUM, the one thing labelled. The view leans in on the window
 * for a moment as the page opens, and lets it go.
 */

const LABELS: LabelSpec[] = [{ id: 'hs-mesh', text: 'RTARIUM', dx: 74, dy: -104, delay: 2600 }]

export function shots(compact: boolean): [Shot, Shot] {
  return compact
    ? [
        { target: HERO_TARGET, dist: 12, azim: 50, elev: 9, frame: [0.5, 0.5] },
        { target: HERO_TARGET, dist: 10.8, azim: 60, elev: 15, frame: [0.5, 0.33] },
      ]
    : [
        // (every opening's place and size: see the Façade overview's heroShots)
        { target: HERO_TARGET, dist: 6.41, azim: 54, elev: 8, frame: [0.656, 0.549] },
        { target: HERO_TARGET, dist: 5.76, azim: 64, elev: 14, frame: [0.656, 0.499] },
      ]
}

export function Hero({ sectionRef }: { sectionRef: RefObject<HTMLElement | null> }) {
  const compact = useIsCompact()
  const [progress] = useScrollProgress(sectionRef, 1, 'height')
  const focus = useRef(0)
  const bus = useMemo(createBus, [])
  const [s0, s1] = useMemo(() => shots(compact), [compact])
  // the moment on RTARIUM: closer to the window, and back (only near the top of the page)
  const shotAt = useMemo(
    () => (p: number) => {
      const s = mixShot(s0, s1, p)
      const f = focus.current * 0.42 * (1 - Math.min(1, p * 3))
      if (f <= 0) return s
      return mixShot(s, { ...s, target: HERO_FOCUS, dist: s.dist * 0.42, azim: s.azim + 12, elev: s.elev + 4 }, f)
    },
    [s0, s1],
  )
  const live = useLive(sectionRef)

  return (
    <section ref={sectionRef} className="fu-hero fs-hero on-yellow" aria-labelledby="fs-title">
      <div className="fu-hero__stage">
        {/* (no 3D: on a phone, the film of it played by the scroll, the element settling, its window opening and the look
            at RTARIUM first; a wide screen keeps its still) */}
        <Stage3D shadows keyLight={false} fallback={compact ? <ScrubFilm name="stud-hero" section={sectionRef} open={6.5} frames={49} /> : <ScrubFilm name="stud-hero-wide" section={sectionRef} open={6.5} frames={49} />}>
          <ScrubRig progress={progress} shotAt={shotAt} sway={1.1} live={live} aspect={compact ? 0.56 : 1.6} turn={HERO_TURN} />
          <HeroCornice bus={bus} play focus={focus} />
          <FollowScroll progress={progress} />
          <LabelProjector bus={bus} bottom={compact ? 260 : 60} />
        </Stage3D>
        {/* (a phone: no label on the model, as every opening there) */}
        {!compact && <Labels bus={bus} labels={LABELS} shown={LABELS.map((l) => l.id)} />}
      </div>

      <header className="fu-hero__head">
        <h1 id="fs-title" className="fu-hero__name">
          Stud Frame Cladding
        </h1>
        <p className="fu-hero__kind">Architectural concrete skins on structural steel stud frames</p>
      </header>

      <div className="fu-hero__foot">
        <Words as="p" className="fu-mega" lines={['Designed for', 'Thermal Movement.']} />
      </div>
      <ScrollCue className="fu-hero__cue" />
    </section>
  )
}
