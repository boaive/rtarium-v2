import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useInView } from '../facade/Story'
import { useLive } from '../facade/unitized/live'
import { Stage3D } from '../facade/three/Stage3D'
import { Asleep } from './three/Asleep'
import { CellRig, type CellShot } from '../facade/three/CellRig'
import { FinishLight, FinishPanel, FINISH_SIZE, FINISH_TARGET } from './three/FinishPanel'
import { usePanelSheet } from './Panels'
import { prefersReducedMotion } from '../lib/motion'
import { FINISHES } from './content'

/**
 * Plain or decorative, on black, as Home sets its three elements (TechSpace; owner, 21 Dec 2026): the two halves of the
 * line on a diagonal, each on its yellow slab, the brochure's panel between them, one of it; bottom left, what it is, the
 * finish to choose, and the way to the technical details. The panel turns from the one finish to the other from its foot
 * up, in one quick sweep of light (owner, 23 and 24 Dec 2026: FinishPanel), which lights the dark behind it as it goes
 * (`.wp-two__glow`). A phone: the same, one under another. Where there is no 3D, a still of each finish, the one chosen
 * coming up over the other the same way.
 */

const SHOT: CellShot = { target: FINISH_TARGET, azim: 33, elev: 4, zoom: 1.15, sway: 3 }

/** with no 3D: the panel in each finish, on one spot; a change comes up from its foot (not on arriving: `turned`) */
function Stills({ picked }: { picked: string }) {
  const [first] = useState(picked)
  const [turned, setTurned] = useState(false)
  if (!turned && picked !== first) setTurned(true)
  const glow = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!turned || prefersReducedMotion()) return
    const up = glow.current?.animate(
      [
        { transform: 'translateY(45%)', opacity: 0 },
        { opacity: 1, offset: 0.1 },
        { opacity: 1, offset: 0.85 },
        { transform: 'translateY(-45%)', opacity: 0 },
      ],
      { duration: 1300, easing: 'cubic-bezier(0.35, 0.1, 0.5, 1)' },
    )
    return () => up?.cancel()
  }, [picked, turned])
  return (
    <>
      <div ref={glow} className="wp-two__glow" />
      {FINISHES.finishes.map((f) => (
        <img key={f.id} className={`wp-two__still ${f.id === picked ? 'is-on' : ''} ${turned ? 'is-turned' : ''}`} src={`/img/walls/finish-${f.id}.webp`} alt="" />
      ))}
    </>
  )
}

export function Finishes() {
  const section = useRef<HTMLElement>(null)
  const live = useLive(section)
  const [ref, inView] = useInView<HTMLDivElement>('0px 0px -30% 0px')
  const [picked, setPicked] = useState('decorative')
  const finish = FINISHES.finishes.find((f) => f.id === picked) ?? FINISHES.finishes[0]
  const label = useId()
  const shot = useMemo(() => () => SHOT, [])
  const glow = useRef<HTMLDivElement>(null)
  const [sheet, openSheet] = usePanelSheet(100)
  return (
    <section ref={section} id="finishes" className="wp-two on-black" aria-labelledby="wp-two-title">
      <div ref={ref} className={`wp-two__in ${inView ? 'is-in' : ''}`}>
        <h2 id="wp-two-title" className="wp-two__a">
          <span>{FINISHES.title}</span>
        </h2>
        <div className="wp-two__stage" aria-hidden="true">
          <div ref={glow} className="wp-two__glow" />
          <Stage3D keyLight={false} fallback={<Stills picked={picked} />}>
            <CellRig shotAt={shot} size={FINISH_SIZE} live={live} />
            <FinishLight live={live} />
            <FinishPanel decorative={picked === 'decorative'} glow={glow} />
            <Asleep />
          </Stage3D>
        </div>
        <p className="wp-two__b">
          <span>{FINISHES.answer}</span>
        </p>
        <div className="wp-two__more">
          <p className="wp-two__lead">{FINISHES.line}</p>
          <div className="system__thick">
            <span id={label} className="system__thick-label">
              {FINISHES.choose}
            </span>
            <div className="system__seg wp-two__seg" role="group" aria-labelledby={label}>
              {FINISHES.finishes.map((f) => (
                <button key={f.id} type="button" className="system__seg-btn" aria-pressed={picked === f.id} onClick={() => setPicked(f.id)}>
                  {f.short}
                </button>
              ))}
            </div>
            <p className="wp-two__said" aria-live="polite">
              {finish.line}
            </p>
          </div>
          <div className="system__cta">
            <button type="button" className="explore explore--line" onClick={openSheet}>
              <span className="explore__label">View all technical details</span>
              <span className="explore__cell" aria-hidden="true">
                <svg viewBox="0 0 20 20" width="20" height="20">
                  <path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </span>
            </button>
          </div>
        </div>
      </div>
      {sheet}
    </section>
  )
}
