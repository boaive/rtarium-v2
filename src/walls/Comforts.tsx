import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ReviewNote } from '../components/Media'
import { prefersReducedMotion } from '../lib/motion'
import { useLive } from '../facade/unitized/live'
import { useInView } from '../facade/Story'
import { Lineage, type LineageWords, type Version } from '../facade/Lineage'
import { Stage3D, LabelProjector, Labels, MovingKeyLight, type LabelSpec } from '../facade/three/Stage3D'
import { createBus } from '../facade/three/kit'
import { CellRig, type CellShot } from '../facade/three/CellRig'
import { COMFORT_SIZE, COMFORT_TARGET, ComfortScene } from './three/ComfortScene'
import { COMFORT_STORIES, COMFORT_WORDS, type Comfort } from './content'

/**
 * What the wall does for the building, told as the Façade page tells what RTARIUM replaces (owner, 21 Dec 2026: "like the
 * 1 steel bar, 2 GFRC section"): thermal comfort, sound comfort, fire safety, and the load it carries, a full screen each,
 * in four boxes about one crossing (Lineage), every one in the same places and colours (owner, 22 Dec 2026). Each has its
 * own scene, told plainly: hot and cool air in the Stud Frame's fine streaks, noise as blue arcs passing, one weight hung
 * from one bolt; and, where the façade has a photograph, the data sheet's figure. A
 * phone: cards stacked one on another, each its drawing, moving.
 */

/** seen on the cut edge, a little of the inner face in view */
const SHOT: CellShot = { target: COMFORT_TARGET, azim: 25, elev: 12, zoom: 1, sway: 4 }
/** the load: closer, on the one bolt and its weight */
const LOAD_SHOT: CellShot = { ...SHOT, target: [0.1, 0.77, 0.1], azim: 30, zoom: 1.16 }
const KEY: [number, number, number] = [3.4, 8, 7.5]

function Scene({ k }: { k: number }) {
  const c = COMFORT_STORIES[k]
  const bus = useMemo(createBus, [])
  const host = useRef<HTMLDivElement>(null)
  const live = useLive(host)
  const shot = useMemo(() => () => (c.id === 'load' ? LOAD_SHOT : SHOT), [c])
  const marks = useMemo<LabelSpec[]>(
    () => [
      { id: 'a', anchor: 'c-a', text: c.marks[0], dx: c.id === 'load' ? 60 : -34, dy: c.id === 'load' ? -44 : -64 },
      { id: 'b', anchor: 'c-b', text: c.marks[1], dx: c.id === 'load' ? -120 : -76, dy: c.id === 'load' ? 50 : 104 },
      ...(c.marks[2] ? [{ id: 'c', anchor: 'c-c', text: c.marks[2], dx: 62, dy: -84 }] : []),
    ],
    [c],
  )
  return (
    <div ref={host} className="fs-panel">
      <Stage3D shadows keyLight={false} release fallback={<img className="wp-fin__still" src={`/img/walls/comfort-${c.id}.webp`} alt="" loading="lazy" />}>
        <CellRig shotAt={shot} size={COMFORT_SIZE} live={live} />
        <MovingKeyLight focus={COMFORT_TARGET} reach={1.9} offset={KEY} />
        <ComfortScene kind={c.id} live={live} bus={bus} />
        <LabelProjector bus={bus} bottom={16} top={16} />
      </Stage3D>
      <Labels bus={bus} labels={marks} shown={marks.map((l) => l.id)} />
    </div>
  )
}

/** a figure that counts up to itself as its box opens, once */
function CountUp({ value }: { value: string }) {
  const [ref, inView] = useInView<HTMLSpanElement>('0px 0px -12% 0px')
  const [shown, setShown] = useState(value)
  const played = useRef(false)
  useEffect(() => {
    if (!inView || played.current) return
    played.current = true
    if (prefersReducedMotion()) return
    const to = Number(value)
    const places = value.split('.')[1]?.length ?? 0
    const start = performance.now()
    let raf = 0
    const step = (now: number) => {
      const u = Math.min(1, Math.max(0, (now - start) / 1300))
      setShown(u < 1 ? (to * (1 - Math.pow(1 - u, 4))).toFixed(places) : value)
      if (u < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(raf)
      setShown(value)
    }
  }, [inView, value])
  return (
    <span ref={ref} className="num">
      <span aria-hidden="true">{shown}</span>
      <span className="visually-hidden">{value}</span>
    </span>
  )
}

function Figure({ k }: { k: number }) {
  const { figure } = COMFORT_STORIES[k]
  return (
    <div className="wp-fact">
      <p className="fs-label">{COMFORT_WORDS.figure}</p>
      <p className="wp-fact__value">
        <CountUp value={figure.value} /> <small>{figure.unit}</small>
      </p>
      <p className="wp-fact__name">
        {figure.name}
        <ReviewNote>Confirm for this panel.</ReviewNote>
      </p>
    </div>
  )
}

/** a phone's drawings: each moves as its scene does (walls.css: .wp-move) */
const ICONS: Record<Comfort, ReactNode> = {
  thermal: (
    <svg viewBox="0 0 40 40" className="wp-move wp-move--air">
      <path d="M3 11c3-3 5 3 9 0s5 3 7 0M3 20c3-3 5 3 9 0s5 3 7 0M3 29c3-3 5 3 9 0s5 3 7 0" />
      <path className="vs__glyph-fill" d="M24 5h7v30h-7z" />
    </svg>
  ),
  sound: (
    <svg viewBox="0 0 40 40" className="wp-move wp-move--waves">
      <path d="M4 16v8h4l6 5V11l-6 5z" />
      <path className="wp-move__a" d="M18 15a8 8 0 0 1 0 10" />
      <path className="wp-move__b" d="M21.5 11.5a13 13 0 0 1 0 17" />
      <path className="vs__glyph-fill" d="M29 5h7v30h-7z" />
    </svg>
  ),
  fire: (
    <svg viewBox="0 0 40 40" className="wp-move wp-move--fire">
      <path className="wp-move__a" d="M13 7c1.500 6 8 8.500 8 16.500a8.500 8.500 0 0 1-17 0c0-4.500 3-6 3.600-9.500 2.200 1 3.400 2.600 4 4.600 1.700-3 2-7.200 1.400-11.600Z" />
      <path className="vs__glyph-fill" d="M27 5h7v30h-7z" />
    </svg>
  ),
  load: (
    <svg viewBox="0 0 40 40" className="wp-move wp-move--drop">
      <path className="vs__glyph-fill" d="M5 5h7v30H5z" />
      <path d="M12 11h15M24 11v8" />
      <path className="wp-move__a" d="M18 19h12v12H18z" />
    </svg>
  ),
}

const VERSIONS: Version[] = COMFORT_STORIES.map((c) => ({
  id: `comfort-${c.id}`,
  name: c.name,
  full: c.full,
  used: c.by,
  replaced: c.line,
  material: c.marks[1],
  thick: 100,
  icon: ICONS[c.id],
  foot: (
    <>
      <span className="fdeck__tag">{c.figure.name}</span>
      <span>
        {c.figure.value} {c.figure.unit}
      </span>
    </>
  ),
}))
const WORDS: LineageWords = { title: COMFORT_WORDS.title, rows: COMFORT_WORDS.rows, used: COMFORT_WORDS.by, replaced: COMFORT_WORDS.line, claim: '' }

export function Comforts() {
  const section = useRef<HTMLElement>(null)
  return <Lineage id="comforts" sectionRef={section} versions={VERSIONS} words={WORDS} panel={(k) => <Scene k={k} />} second={(k) => <Figure k={k} />} finale={false} paged steady phone="cards" />
}
