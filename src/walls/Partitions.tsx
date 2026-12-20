import { ReviewNote } from '../components/Media'
import { useInView } from '../facade/Story'
import { PARTITIONS, REVIEW } from './content'

/**
 * Solid wall panels for interiors, on black, before the panel itself is opened: what it is, the figures given for it, and
 * where it is used.
 */
export function Partitions() {
  const [ref, inView] = useInView<HTMLDivElement>('0px 0px -25% 0px')
  return (
    <section id="solid-wall-panels" className="wp-part on-black" aria-labelledby="wp-part-title">
      <div ref={ref} className={`wp-part__in ${inView ? 'is-in' : ''}`}>
        <div className="wp-part__words">
          <h2 id="wp-part-title" className="wp-h">
            {PARTITIONS.title}
          </h2>
          {PARTITIONS.lines.map((l) => (
            <p key={l} className="wp-lede">
              {l}
            </p>
          ))}
        </div>
        <div className="wp-part__side">
          <dl className="wp-part__figs">
            {PARTITIONS.figures.map(([name, value, unit]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  <span className="num">{value}</span> <small>{unit}</small>
                </dd>
              </div>
            ))}
          </dl>
          <ReviewNote>{REVIEW.partitions}</ReviewNote>
          <h3 className="wp-part__label">Typical uses</h3>
          <ul className="wp-part__uses">
            {PARTITIONS.uses.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
