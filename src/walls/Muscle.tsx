import { useRef, type CSSProperties, type ReactNode } from 'react'
import { ReviewNote } from '../components/Media'
import { useIsCompact } from '../lib/motion'
import { useInView } from '../facade/Story'
import { useLive } from '../facade/unitized/live'
import { Stage3D } from '../facade/three/Stage3D'
import { LoopFilm } from '../facade/films'
import { TestsTrio } from './three/TestsTrio'
import { MUSCLE, REVIEW, type Test } from './content'

/**
 * The concrete muscle, on warm white: what the panel is built to take, as the three impact tests, a column each, as the
 * streams stand (a band under the header, its line, the columns), the test itself over each. What a test found has its
 * place under what it proves, shown once there is a result to show (content: `Test.result`). A phone: the three in rows,
 * a hairline drawing beside each.
 */

export const TESTS = MUSCLE.tests.map((t) => t.id)

/** a phone's drawings: the bag and the ball swung at the wall, the weight over the panel */
const ICONS: Record<Test['id'], ReactNode> = {
  bag: (
    <>
      <path d="M8 5v30M12 5h12M22 5l6 11" />
      <path className="wp-test__fill" d="M28 15l6 4 1 11-4 2-6-8z" />
    </>
  ),
  ball: (
    <>
      <path d="M8 5v30M12 5h12M22 5l8 17" />
      <circle className="wp-test__fill" cx="31.5" cy="26" r="4.2" />
    </>
  ),
  weight: (
    <>
      <path d="M5 30h30M9 30v5M31 30v5M14 5v21M26 5v21" />
      <path className="wp-test__fill" d="M15 10h10v8H15z" />
    </>
  ),
}

export function Muscle() {
  const compact = useIsCompact()
  const section = useRef<HTMLElement>(null)
  const live = useLive(section)
  const [cols, inView] = useInView<HTMLOListElement>('0px 0px -20% 0px')
  return (
    <section ref={section} id="concrete-muscle" className="wp-tests on-light" aria-labelledby="wp-tests-title">
      <header className="wp-tests__head">
        <h2 id="wp-tests-title" className="wp-h">
          {MUSCLE.title}
        </h2>
        <p className="wp-lede">
          {MUSCLE.line}
          <ReviewNote>{REVIEW.tests}</ReviewNote>
        </p>
      </header>
      <div className="wp-tests__stage">
        {!compact && (
          <div className="wp-tests__canvas" aria-hidden="true">
            <Stage3D shadows keyLight={false} fallback={<LoopFilm name="wp-tests-wide" front />}>
              <TestsTrio ids={TESTS} play={inView} live={live} />
            </Stage3D>
          </div>
        )}
        <ol ref={cols} className={`wp-tests__cols ${inView ? 'is-in' : ''}`}>
          {MUSCLE.tests.map((t, i) => (
            <li key={t.id} className="wp-test" style={{ '--i': i } as CSSProperties}>
              {compact && (
                <svg className="wp-test__icon" viewBox="0 0 40 40" aria-hidden="true">
                  {ICONS[t.id]}
                </svg>
              )}
              <div className="wp-test__words">
                <h3 className="wp-test__name">{t.name}</h3>
                <dl className="wp-test__facts">
                  <dt>What it proves</dt>
                  <dd>{t.proves}</dd>
                  {t.result && (
                    <>
                      <dt>Result</dt>
                      <dd>{t.result}</dd>
                    </>
                  )}
                </dl>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
