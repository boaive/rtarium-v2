import { useMemo, useRef, type CSSProperties } from 'react'
import { useInView } from '../facade/Story'
import { useIsCompact } from '../lib/motion'
import { useLive } from '../facade/unitized/live'
import { Stage3D, MovingKeyLight } from '../facade/three/Stage3D'
import { CellRig, type CellShot } from '../facade/three/CellRig'
import { FIXING_SIZE, FIXING_TARGET, FixingTrio } from './three/FixingTrio'
import { FIXING } from './content'

/** straight on, a little above: the three models in their discs */
const FIXING_SHOT: CellShot = { target: FIXING_TARGET, azim: 0, elev: 10, zoom: 1, sway: 3 }

/**
 * Fixed from behind, on warm white: the brochure's three steps, each its number, its model in a yellow disc, its name and
 * its line. One canvas carries the three models over the row of discs. Where there is no 3D, a still of them.
 */
export function Fixing() {
  const section = useRef<HTMLElement>(null)
  const live = useLive(section)
  const [ref, inView] = useInView<HTMLOListElement>('0px 0px -4% 0px')
  // (a phone: a picture of it. A phone's browser keeps eight live scenes, and this one hardly moves)
  const compact = useIsCompact()
  const still = <img className="wp-fin__still" src="/img/walls/fixing.webp" alt="" loading="lazy" />
  const shot = useMemo(() => () => FIXING_SHOT, [])
  return (
    <section ref={section} id="fixing" className="wp-fix on-light" aria-labelledby="wp-fix-title">
      <h2 id="wp-fix-title" className="wp-h wp-fix__title">
        {FIXING.title[0]} <span>{FIXING.title[1]}</span>
      </h2>
      <div className="wp-fix__row">
        <div className="wp-fix__discs" aria-hidden="true">
          {FIXING.steps.map((s, i) => (
            <div key={s.id} className="wp-fix__cell">
              <span className="wp-fix__num">{i + 1}</span>
              <span className="wp-fix__disc" />
            </div>
          ))}
        </div>
        <div className="wp-fix__stage" aria-hidden="true">
          {compact ? still : (
            <Stage3D shadows keyLight={false} fallback={still}>
              <CellRig shotAt={shot} size={FIXING_SIZE} live={live} />
              <MovingKeyLight focus={FIXING_TARGET} reach={2.4} offset={[-3, 8, 7]} />
              <FixingTrio />
            </Stage3D>
          )}
        </div>
      </div>
      <ol ref={ref} className={`wp-fix__steps ${inView ? 'is-in' : ''}`}>
        {FIXING.steps.map((s, i) => (
          <li key={s.id} style={{ '--i': i } as CSSProperties}>
            <h3>{s.name}</h3>
            <p>{s.line}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
