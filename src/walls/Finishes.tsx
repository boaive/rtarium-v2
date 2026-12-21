import { useMemo, useRef, type CSSProperties } from 'react'
import { useInView } from '../facade/Story'
import { useLive } from '../facade/unitized/live'
import { Stage3D, MovingKeyLight } from '../facade/three/Stage3D'
import { CellRig, type CellShot } from '../facade/three/CellRig'
import { FINISHES_SIZE, FINISHES_TARGET, FinishesScene } from './three/FinishesScene'
import { FINISHES } from './content'

/** from the front, a little to the right (so the panels' right edges show their layers), a little from above */
export const FINISHES_SHOT: CellShot = { target: FINISHES_TARGET, azim: 10, elev: 9, zoom: 1, sway: 5 }

/**
 * Plain or decorative, on warm white: the brochure's line and its two finishes on the left; on the right, in a black box,
 * its two panels standing side by side, each named under it. Where there is no 3D, a still of the same.
 */
export function Finishes() {
  const section = useRef<HTMLElement>(null)
  const live = useLive(section)
  const [ref, inView] = useInView<HTMLDivElement>('0px 0px -25% 0px')
  const shot = useMemo(() => () => FINISHES_SHOT, [])
  return (
    <section ref={section} id="finishes" className="wp-made wp-fin on-light" aria-labelledby="wp-fin-title">
      <div ref={ref} className="wp-made__words">
        <h2 id="wp-fin-title" className="wp-h">
          {FINISHES.title}
        </h2>
        <p className="wp-lede">{FINISHES.line}</p>
        <dl className={`wp-fin__list ${inView ? 'is-in' : ''}`}>
          {FINISHES.finishes.map((f, i) => (
            <div key={f.id} style={{ '--i': i } as CSSProperties}>
              <dt>{f.name}</dt>
              <dd>{f.line}</dd>
            </div>
          ))}
        </dl>
      </div>
      <figure className="wp-made__box wp-fin__box">
        <Stage3D shadows keyLight={false} fallback={<img className="wp-fin__still" src="/img/walls/finishes.webp" alt="" loading="lazy" />}>
          <CellRig shotAt={shot} size={FINISHES_SIZE} live={live} />
          {/* (from the right, in front: the panels' edges, where the core shows, in the light) */}
          <MovingKeyLight focus={FINISHES_TARGET} reach={3.4} offset={[7, 8, 6]} />
          <FinishesScene />
        </Stage3D>
        <figcaption className="wp-fin__names" aria-hidden="true">
          {FINISHES.finishes.map((f) => (
            <span key={f.id}>{f.name}</span>
          ))}
        </figcaption>
      </figure>
    </section>
  )
}
