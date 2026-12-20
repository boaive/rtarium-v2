import { useMemo, useRef, type CSSProperties } from 'react'
import { ReviewNote } from '../components/Media'
import { useIsCompact } from '../lib/motion'
import { useInView } from '../facade/Story'
import { useLive } from '../facade/unitized/live'
import { Stage3D, MovingKeyLight } from '../facade/three/Stage3D'
import { CellRig, type CellShot } from '../facade/three/CellRig'
import { StepFilm } from '../facade/films'
import { CALIPER_SIZE, CALIPER_STILL, CaliperScene } from './three/CaliperScene'
import { PRECISION, REVIEW } from './content'

/** seen from a front diagonal, a little from above, swaying only a touch */
export const CALIPER_SHOT: CellShot = { target: [0, 0.03, 0.06], azim: 28, elev: 18, zoom: 1, sway: 2 }

/** its film where there is no 3D: played once, then held where it reads the panel */
const ONCE = [CALIPER_STILL * 1000]

/**
 * Factory precision, on yellow: how the panels are made, their size set large, what that saves on site; beside it, in a
 * black box, a caliper on a panel's edge.
 */
export function Precision() {
  const compact = useIsCompact()
  const section = useRef<HTMLElement>(null)
  const live = useLive(section)
  const [ref, inView] = useInView<HTMLDivElement>('0px 0px -25% 0px')
  const shot = useMemo(() => () => CALIPER_SHOT, [])
  return (
    <section ref={section} id="factory-precision" className="wp-made on-yellow" aria-labelledby="wp-made-title">
      <div ref={ref} className="wp-made__words">
        <h2 id="wp-made-title" className="wp-h">
          {PRECISION.title}
        </h2>
        <p className="wp-lede">{PRECISION.line}</p>
        <p className="wp-made__size">
          <strong>{PRECISION.size},</strong> {PRECISION.sizeLine}
          <ReviewNote>{REVIEW.size}</ReviewNote>
        </p>
        <ul className={`wp-made__points ${inView ? 'is-in' : ''}`}>
          {PRECISION.points.map((p, i) => (
            <li key={p} style={{ '--i': i } as CSSProperties}>
              {p}
            </li>
          ))}
        </ul>
      </div>
      <div className="wp-made__box on-black" aria-hidden="true">
        <Stage3D shadows keyLight={false} fallback={<StepFilm name={compact ? 'wp-precision' : 'wp-precision-wide'} k={0} turn={0} ms={ONCE} />}>
          <CellRig shotAt={shot} size={CALIPER_SIZE} live={live} />
          <MovingKeyLight focus={CALIPER_SHOT.target} reach={0.8} offset={[-4, 10, 7.5]} />
          <CaliperScene live={live} />
        </Stage3D>
      </div>
    </section>
  )
}
