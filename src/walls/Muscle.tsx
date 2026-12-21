import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { prefersReducedMotion, useIsCompact } from '../lib/motion'
import { useLive } from '../facade/unitized/live'
import { Lineage, type LineageWords, type Version } from '../facade/Lineage'
import { ReviewNote } from '../components/Media'
import { Stage3D, LabelProjector, Labels, MovingKeyLight, type LabelSpec } from '../facade/three/Stage3D'
import { createBus } from '../facade/three/kit'
import { CellRig } from '../facade/three/CellRig'
import { HIT, offAt, TEST_SIZE, TestScene, testShot } from './three/TestScene'
import { MUSCLE, REVIEW, type Test } from './content'

/**
 * The concrete muscle's three impact tests, a full screen each, told as the flooring page tells its layer (owner, 21 Dec
 * 2026: "like the oldest problem in flooring"): four boxes about one crossing (Lineage), the test itself in the largest,
 * slowed as it strikes, and beside it how it is made, drawn, keeping its time. What a test found has its place, shown once
 * there is a result to show (content: `Test.result`). A phone: cards stacked one on another, each with its drawing, moving.
 */

/** the blocks take turns: the test's box on black, on warm white, on black (Lineage: its two layouts) */
const isDark = (k: number) => k % 2 === 0

function Scene({ k, clock }: { k: number; clock: { current: number } }) {
  const t = MUSCLE.tests[k]
  const bus = useMemo(createBus, [])
  const host = useRef<HTMLDivElement>(null)
  const live = useLive(host)
  const shot = useMemo(() => () => testShot(t.id, clock.current), [t, clock])
  const marks = useMemo<LabelSpec[]>(
    () => [
      { id: 'body', anchor: 't-body', text: t.marks[0], dx: 58, dy: t.id === 'weight' ? -46 : 64 },
      { id: 'panel', anchor: 't-panel', text: t.marks[1], dx: t.id === 'ball' ? -120 : t.id === 'weight' ? 96 : 74, dy: t.id === 'ball' ? 110 : 60 },
    ],
    [t],
  )
  return (
    <div ref={host} className="fs-panel">
      <Stage3D shadows keyLight={false} release fallback={<img className="wp-fin__still" src={`/img/walls/test-${t.id}.webp`} alt="" loading="lazy" />}>
        <CellRig shotAt={shot} size={TEST_SIZE} live={live} />
        <MovingKeyLight focus={KEY_AT} reach={2.6} offset={KEY} />
        <TestScene kind={t.id} live={live} clock={clock} bus={bus} dark={isDark(k)} />
        <LabelProjector bus={bus} bottom={16} top={16} />
      </Stage3D>
      <Labels bus={bus} labels={marks} shown={marks.map((l) => l.id)} />
    </div>
  )
}
const KEY_AT: [number, number, number] = [0.2, 1.2, 0]
const KEY: [number, number, number] = [4.5, 9, 7]

/**
 * How the test is made, drawn in hairlines: the panel in section, the body on its way to it, how far it falls (h), and the
 * force spreading into the panel as it strikes; it keeps the scene's time beside it, slow where that is slow
 */
function HowMade({ k, clock }: { k: number; clock: { current: number } }) {
  const t = MUSCLE.tests[k]
  const svg = useRef<HTMLDivElement>(null)
  const body = useRef<SVGGElement>(null)
  const rings = useRef<(SVGPathElement | null)[]>([])
  const live = useLive(svg)
  // the pendulum's pivot, its length (px) and how far it is drawn back (deg); the weight's fall (px)
  const X = 96
  const Y = 14
  const L = 128
  const top = t.id === 'bag' ? 50 : 62
  const drop = 104
  const flat = t.id === 'weight'
  useEffect(() => {
    if (prefersReducedMotion()) return
    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (!live.current) return
      const s = clock.current
      const off = offAt(t.id, s)
      body.current?.setAttribute('transform', flat ? `translate(0 ${(-off * drop).toFixed(2)})` : `rotate(${(-off * top).toFixed(2)} ${X} ${Y})`)
      const u = s - HIT[t.id]
      rings.current.forEach((el, i) => {
        if (!el) return
        const a = u * 2.4 - i * 0.16
        const on = a > 0 && a < 1.6
        el.style.opacity = on ? (0.95 * Math.exp(-a * 2.4)).toFixed(3) : '0'
        if (!on) return
        const r = 6 + 62 * (1 - Math.exp(-a * 2.6))
        el.setAttribute('d', flat ? `M${130 - r} 142 A${r} ${r} 0 0 0 ${130 + r} 142` : `M${X - 14} ${Y + L - r} A${r} ${r} 0 0 0 ${X - 14} ${Y + L + r}`)
      })
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [t.id, clock, live, flat, top])
  const a = (top * Math.PI) / 180
  const up = { x: X + L * Math.sin(a), y: Y + L * Math.cos(a) }
  const rest = Y + L
  return (
    <div ref={svg} className="wp-how">
      <p className="fs-label">{MUSCLE.how}</p>
      <svg className="wp-how__fig" viewBox="0 0 260 178" aria-hidden="true">
        <defs>
          <clipPath id={`how-${t.id}`}>{flat ? <rect x="40" y="142" width="180" height="22" /> : <rect x={X - 36} y="26" width="22" height="146" />}</clipPath>
        </defs>
        {flat ? (
          <>
            <path className="wp-how__skin" d="M40 142h180v5H40zM40 159h180v5H40z" />
            <path className="wp-how__line" d="M40 142h180v22H40zM40 147h180M40 159h180M56 164v10M204 164v10" />
            <path className="wp-how__line" d="M106 8v128M154 8v128M100 8h60" />
            <path className="wp-how__dim" d={`M196 ${142 - drop}v${drop}M190 ${142 - drop}h12M190 142h12`} />
            <text className="wp-how__h" x="208" y={142 - drop / 2 + 4}>
              h
            </text>
          </>
        ) : (
          <>
            <path className="wp-how__skin" d={`M${X - 36} 26h5v146h-5zM${X - 19} 26h5v146h-5z`} />
            <path className="wp-how__line" d={`M${X - 36} 26h22v146h-22zM${X - 31} 26v146M${X - 19} 26v146M${X - 46} 172h42M${X - 40} 14h52`} />
            <path className="wp-how__dash" d={`M${X} ${rest}A${L} ${L} 0 0 0 ${up.x.toFixed(1)} ${up.y.toFixed(1)}`} />
            <path className="wp-how__dim" d={`M236 ${up.y.toFixed(1)}V${rest}M230 ${up.y.toFixed(1)}h12M230 ${rest}h12`} />
            <text className="wp-how__h" x="246" y={(up.y + rest) / 2 + 4}>
              h
            </text>
          </>
        )}
        <g clipPath={`url(#how-${t.id})`}>
          {[0, 1, 2].map((i) => (
            <path key={i} ref={(el) => void (rings.current[i] = el)} className="wp-how__ring" style={{ opacity: 0 }} />
          ))}
        </g>
        <g ref={body} transform={flat ? `translate(0 ${-drop})` : `rotate(${-top} ${X} ${Y})`}>
          {flat ? (
            <path className="wp-how__body" d="M112 118h36v18q0 6-18 6t-18-6z" />
          ) : (
            <>
              <path className="wp-how__line" d={`M${X} ${Y}V${rest - (t.id === 'bag' ? 30 : 9)}`} />
              {t.id === 'bag' ? <path className="wp-how__body" d={`M${X - 4} ${rest - 30}h8l10 30-10 30h-8l-10-30z`} /> : <circle className="wp-how__body" cx={X} cy={rest} r="9" />}
            </>
          )}
        </g>
      </svg>
      <p className="wp-how__text">{t.how}</p>
    </div>
  )
}

/** a phone's drawings: each swings or falls as its test does (walls.css: .wp-move) */
const ICONS: Record<Test['id'], ReactNode> = {
  bag: (
    <svg viewBox="0 0 40 40" className="wp-move wp-move--swing">
      <path d="M8 5v30M5 5h20" />
      <g className="wp-move__a">
        <path d="M17 5v9" />
        <path className="vs__glyph-fill" d="M15 14h4l4 9-4 9h-4l-4-9z" />
      </g>
    </svg>
  ),
  ball: (
    <svg viewBox="0 0 40 40" className="wp-move wp-move--swing">
      <path d="M8 5v30M5 5h20" />
      <g className="wp-move__a">
        <path d="M17 5v17" />
        <circle className="vs__glyph-fill" cx="17" cy="26" r="4.4" />
      </g>
    </svg>
  ),
  weight: (
    <svg viewBox="0 0 40 40" className="wp-move wp-move--drop">
      <path d="M5 30h30M9 30v5M31 30v5M14 4v25M26 4v25" />
      <path className="vs__glyph-fill wp-move__a" d="M15 20h10v9H15z" />
    </svg>
  ),
}

/** a phone's card says how the test is made under what it proves; the wide screen draws it, in a box of its own */
const CARDS: Version[] = MUSCLE.tests.map((t) => ({
  id: `test-${t.id}`,
  name: t.name,
  full: t.full,
  used: t.how,
  replaced: t.proves,
  material: t.marks[1],
  thick: 100,
  icon: ICONS[t.id],
  foot: t.result ? (
    <>
      <span className="fdeck__tag">Result</span>
      <span>{t.result}</span>
    </>
  ) : null,
}))
const BOXES: Version[] = CARDS.map((v) => ({ ...v, used: undefined }))
const WORDS: LineageWords = { title: MUSCLE.title, rows: MUSCLE.rows, used: MUSCLE.how, replaced: MUSCLE.proves, claim: '' }

export function Muscle() {
  const compact = useIsCompact()
  const section = useRef<HTMLElement>(null)
  /** each test's own time, kept by its scene, read by its drawing */
  const clocks = useMemo(() => MUSCLE.tests.map(() => ({ current: 0 })), [])
  return (
    <>
      <Lineage
        id="concrete-muscle"
        sectionRef={section}
        versions={compact ? CARDS : BOXES}
        words={WORDS}
        panel={(k) => <Scene k={k} clock={clocks[k]} />}
        second={(k) => <HowMade k={k} clock={clocks[k]} />}
        finale={false}
        paged
        phone="cards"
      />
      <ReviewNote>{REVIEW.tests}</ReviewNote>
    </>
  )
}
