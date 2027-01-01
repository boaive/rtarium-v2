import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { useIsCompact } from '../lib/motion'
import { ReviewNote } from '../components/Media'
import type { Progress } from '../facade/progress'
import { FailGrid, type FailSceneOf, type Reason } from '../flooring/FailCards'
import { ListingScreen, type ListingPoint } from '../facade/ListingScreen'
import { Asleep } from './three/Asleep'
import { offAt, sinceHit, TestScene, testTime } from './three/TestScene'
import { MUSCLE, REVIEW, type Test } from './content'

/**
 * The concrete muscle's three impact tests, laid out as the flooring pages' "Where the screed fails" (owner, 22 Dec 2026):
 * a wide screen's, a card each on black (FailGrid), the test over its number, name and what it proves, playing by itself;
 * a card opens across the panel. A phone's, that section's one held screen (ListingScreen), each test drawn in lines
 * rather than another three live scenes: the page's own already come near the eight a phone's browser keeps. What a test
 * found takes its line's place once there is a result to show (content: `Test.result`).
 */

/** a card's scene: its own test, whichever stretch of the cards' time (`beats`) it is given */
function Impact({ t, live }: { t: Progress; live: { current: boolean } }) {
  const [k] = useState(() => Math.min(MUSCLE.tests.length - 1, Math.floor(t.value)))
  const own = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  useEffect(() => {
    const on = () => {
      own.value = t.value - k
      own.listeners.forEach((f) => f())
    }
    on()
    t.listeners.add(on)
    return () => void t.listeners.delete(on)
  }, [t, own, k])
  return (
    <>
      <TestScene kind={MUSCLE.tests[k].id} t={own} live={live} />
      <Asleep />
    </>
  )
}
const scene: FailSceneOf = (t, _bus, _compact, _room, live) => <Impact t={t} live={live} />
const BEATS = MUSCLE.tests.map((_, k): [number, number] => [k, k + 0.98])
const REASONS: Reason[] = MUSCLE.tests.map((t) => ({ id: t.id, name: t.name, line: t.result ?? `${t.proves}.`, labels: [], note: <ReviewNote>{REVIEW.tests}</ReviewNote> }))

/** a test's still picture, where a wide screen has no 3D */
const still = (k: number) => <img className="wp-fin__still" src={`/img/walls/test-${MUSCLE.tests[k].id}.webp`} alt="" loading="lazy" />

/**
 * A test in lines: the panel in section, the body swinging or falling onto it as the page goes, its way there dashed, and
 * the force running out through the panel from the blow
 */
function drawingOf(id: Test['id']): ComponentType<{ t: Progress; on: boolean }> {
  // the pendulum's pivot, its length (px) and how far it is drawn back (deg); the weight's fall (px)
  const X = 96
  const Y = 14
  const L = 128
  const top = id === 'bag' ? 50 : 62
  const drop = 104
  const flat = id === 'weight'
  const a = (top * Math.PI) / 180
  const up = { x: X + L * Math.sin(a), y: Y + L * Math.cos(a) }
  const rest = Y + L
  const place = (off: number) => (flat ? `translate(0 ${(-off * drop).toFixed(2)})` : `rotate(${(-off * top).toFixed(2)} ${X} ${Y})`)
  return function Drawing({ t }) {
    const body = useRef<SVGGElement>(null)
    const rings = useRef<(SVGPathElement | null)[]>([])
    useEffect(() => {
      const draw = () => {
        const s = testTime(id, t.value)
        body.current?.setAttribute('transform', place(offAt(id, s)))
        const u = sinceHit(id, s)
        rings.current.forEach((el, i) => {
          if (!el) return
          const age = u * 3.4 - i * 0.2
          const on = age > 0 && age < 1.8
          el.style.opacity = on ? (0.95 * Math.exp(-age * 1.7)).toFixed(3) : '0'
          if (!on) return
          const r = 6 + 66 * (1 - Math.exp(-age * 2.2))
          el.setAttribute('d', flat ? `M${130 - r} 142 A${r} ${r} 0 0 0 ${130 + r} 142` : `M${X - 14} ${rest - r} A${r} ${r} 0 0 0 ${X - 14} ${rest + r}`)
        })
      }
      draw()
      t.listeners.add(draw)
      return () => void t.listeners.delete(draw)
    }, [t])
    return (
      <div className="wp-how">
        <svg className="wp-how__fig" viewBox={flat ? '30 0 200 178' : '44 4 190 176'}>
          <defs>
            <clipPath id={`how-${id}`}>{flat ? <rect x="40" y="142" width="180" height="22" /> : <rect x={X - 36} y="26" width="22" height="146" />}</clipPath>
          </defs>
          {flat ? (
            <>
              <path className="wp-how__skin" d="M40 142h180v5H40zM40 159h180v5H40z" />
              <path className="wp-how__line" d="M40 142h180v22H40zM40 147h180M40 159h180M56 164v10M204 164v10" />
              <path className="wp-how__line" d="M106 8v128M154 8v128M100 8h60" />
            </>
          ) : (
            <>
              <path className="wp-how__skin" d={`M${X - 36} 26h5v146h-5zM${X - 19} 26h5v146h-5z`} />
              <path className="wp-how__line" d={`M${X - 36} 26h22v146h-22zM${X - 31} 26v146M${X - 19} 26v146M${X - 46} 172h42M${X - 40} 14h52`} />
              <path className="wp-how__dash" d={`M${X} ${rest}A${L} ${L} 0 0 0 ${up.x.toFixed(1)} ${up.y.toFixed(1)}`} />
            </>
          )}
          <g clipPath={`url(#how-${id})`}>
            {[0, 1, 2].map((i) => (
              <path key={i} ref={(el) => void (rings.current[i] = el)} className="wp-how__ring" style={{ opacity: 0 }} />
            ))}
          </g>
          <g ref={body} transform={place(1)}>
            {flat ? (
              <path className="wp-how__body" d="M112 118h36v18q0 6-18 6t-18-6z" />
            ) : (
              <>
                <path className="wp-how__line" d={`M${X} ${Y}V${rest - (id === 'bag' ? 30 : 9)}`} />
                {id === 'bag' ? <path className="wp-how__body" d={`M${X - 4} ${rest - 30}h8l10 30-10 30h-8l-10-30z`} /> : <circle className="wp-how__body" cx={X} cy={rest} r="9" />}
              </>
            )}
          </g>
        </svg>
      </div>
    )
  }
}

const POINTS: ListingPoint[] = MUSCLE.tests.map((t) => ({ id: t.id, head: t.head.join(' '), line: `${t.proves}.`, tag: t.result ?? t.by, Drawing: drawingOf(t.id) }))

export function Muscle() {
  const title = MUSCLE.title.replace(/\.$/, '')
  return useIsCompact() ? <ListingScreen id="concrete-muscle" title={title} points={POINTS} /> : <FailGrid id="concrete-muscle" title={title} label={MUSCLE.rows} reasons={REASONS} beats={BEATS} labels={[]} scene={scene} fallback={still} />
}
