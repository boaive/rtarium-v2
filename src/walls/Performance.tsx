import type { CSSProperties } from 'react'
import { ReviewNote } from '../components/Media'
import { useInView } from '../facade/Story'
import { PERFORMANCE } from './content'

/**
 * Performance at a glance, on black: the insulated curtain wall's figures (the client's data sheet), large, each under its
 * name on hairlines, rising in turn as the screen arrives.
 */
export function Performance() {
  const [ref, inView] = useInView<HTMLDListElement>('0px 0px -20% 0px')
  return (
    <section id="performance" className="wp-perf on-black" aria-labelledby="wp-perf-title">
      <h2 id="wp-perf-title" className="wp-h">
        Performance at a glance.
      </h2>
      <dl ref={ref} className={`wp-perf__grid ${inView ? 'is-in' : ''}`}>
        {PERFORMANCE.map((p, i) => (
          <div key={p.name} className="wp-perf__cell" style={{ '--i': i } as CSSProperties}>
            <dt>{p.name}</dt>
            {p.values.map(([value, unit, note], k) => (
              <dd key={value} className={k ? 'wp-perf__value is-second' : 'wp-perf__value'}>
                <span className="num">{value}</span> <small>{unit}</small>
                {note && <em>{note}</em>}
              </dd>
            ))}
            {p.review && (
              <dd className="wp-perf__review">
                <ReviewNote>{p.review}</ReviewNote>
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  )
}
