import { useEffect, useRef, type ComponentType, type ReactNode } from 'react'
import type { Progress } from '../facade/progress'
import { COMFORT_STORIES, type Comfort } from './content'

/**
 * A phone's comforts, drawn in lines (ListingScreen: Drawing) as the wide screen's scenes draw them (ComfortScene): the
 * wall cut through, the same thin warm and cool lines, the speaker and its waves, the wire that shorts and the fire it
 * starts, the weight on its bracket; the data sheet's figure under it. How far the page has scrolled it is `--k` (0..1);
 * what moves in time is CSS (walls.css: .wp-draw), and only while it is the one in play.
 */

const C = 120
/** the wall in section: its two faces, and a skin's thickness */
const [L, R, SKIN, TOP, FOOT] = [132, 168, 7, -2, 214]

function Wall() {
  return (
    <>
      <path className="wp-draw__core" d={`M${L + SKIN} ${TOP}H${R - SKIN}V${FOOT}H${L + SKIN}z`} />
      <path className="wp-draw__skin" d={`M${L} ${TOP}h${SKIN}v${FOOT - TOP}h-${SKIN}zM${R - SKIN} ${TOP}h${SKIN}v${FOOT - TOP}h-${SKIN}z`} />
      <path className="wp-draw__wall" d={`M${L} ${TOP}H${R}V${FOOT}H${L}zM${L + SKIN} ${TOP}V${FOOT}M${R - SKIN} ${TOP}V${FOOT}M${L - 18} ${FOOT}H${R + 18}`} />
    </>
  )
}

/** a thin line, faint, with a light running along it the way it flows; `k`: where in its round it starts */
function Flow({ d, tone, k }: { d: string; tone: 'warm' | 'cool'; k: number }) {
  return (
    <g className={`wp-draw__${tone}`}>
      <path className="wp-draw__flow" d={d} pathLength={1} />
      <path className="wp-draw__run" d={d} pathLength={1} style={{ animationDelay: `${(-k * 7).toFixed(2)}s` }} />
    </g>
  )
}

const COLD = [0, 1, 2].map((i) => {
  const half = 74 - i * 27
  const x = R + 14 + i * 12
  const r = Math.min(half, 30)
  return `M300 ${C - half + 2}C270 ${C - half - 5} 250 ${C - half + 3} ${x + r} ${C - half}A${r} ${r} 0 0 0 ${x} ${C - half + r}V${C + half - r}A${r} ${r} 0 0 0 ${x + r} ${C + half}C250 ${C + half - 3} 270 ${C + half + 5} 300 ${C + half - 2}`
})
/** the hot air outside, the same the other way round: it comes to the outer face, turns and is sent back */
const HEAT = [0, 1, 2].map((i) => {
  const half = 74 - i * 27
  const x = L - 14 - i * 12
  const r = Math.min(half, 30)
  return `M0 ${C - half + 2}C30 ${C - half - 5} 50 ${C - half + 3} ${x - r} ${C - half}A${r} ${r} 0 0 1 ${x} ${C - half + r}V${C + half - r}A${r} ${r} 0 0 1 ${x - r} ${C + half}C50 ${C + half - 3} 30 ${C + half + 5} 0 ${C + half - 2}`
})

/** a crest: an arc about (x, C), `r` from it, opening to the right (`way` 1) or the left */
const crest = (x: number, r: number, way: 1 | -1, half = 0.66) => {
  const [dx, dy] = [r * Math.cos(half), r * Math.sin(half)]
  return `M${(x + way * dx).toFixed(1)} ${(C - dy).toFixed(1)}A${r} ${r} 0 0 ${way > 0 ? 1 : 0} ${(x + way * dx).toFixed(1)} ${(C + dy).toFixed(1)}`
}
const MOUTH = 58

const FIG: Record<Comfort, ReactNode> = {
  thermal: (
    <>
      {HEAT.map((d, i) => (
        <Flow key={d} d={d} tone="warm" k={(i * 0.381 + 0.7) % 1} />
      ))}
      <g className="wp-draw__late">
        {COLD.map((d, i) => (
          <Flow key={d} d={d} tone="cool" k={(i * 0.381 + 0.2) % 1} />
        ))}
      </g>
      <Wall />
    </>
  ),
  sound: (
    <>
      {/* the loudspeaker on its stand, seen a little from its front */}
      <path className="wp-draw__steel wp-draw__stand" d="M37 150V212M26 213H48" />
      <path className="wp-draw__solid" d="M38 88H25Q22 88 22 91V149Q22 152 25 152H38z" />
      <path className="wp-draw__solid wp-draw__solid--front" d="M38 88H51Q54 88 54 91V149Q54 152 51 152H38z" />
      <ellipse className="wp-draw__driver" cx="46" cy="101" rx="3" ry="6" />
      <ellipse className="wp-draw__driver" cx="46" cy="130" rx="5.6" ry="13" />
      <ellipse className="wp-draw__driver wp-draw__driver--cap" cx="45.4" cy="130" rx="2" ry="4.6" />
      <g clipPath="url(#draw-out)" className="wp-draw__cool">
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} className="wp-draw__wave" d={crest(MOUTH, 92, 1)} style={{ animationDelay: `${(-i * 0.8).toFixed(2)}s` }} />
        ))}
        <g className="wp-draw__late">
          <path className="wp-draw__back" d={crest(2 * L - MOUTH, 92, -1, 0.4)} />
          <path className="wp-draw__back" d={crest(2 * L - MOUTH, 92, -1, 0.4)} style={{ animationDelay: '-1.6s' }} />
        </g>
      </g>
      <g className="wp-draw__cool wp-draw__late">
        <path className="wp-draw__left" d={crest(MOUTH, 128, 1, 0.14)} />
        <path className="wp-draw__left" d={crest(MOUTH, 139, 1, 0.1)} style={{ opacity: 0.2 }} />
      </g>
      <Wall />
    </>
  ),
  fire: (
    <>
      <g className="wp-draw__grow">
        <path className="wp-draw__flame" d="M115 74c1 26 15 44 15 78 0 24-10 42-24 42s-25-15-25-34c0-17 10-25 13-40 6 5 9 11 10 18 9-17 14-38 11-64z" />
        <path className="wp-draw__flame wp-draw__flame--in" d="M112 118c1 16 10 24 10 45 0 17-7 29-17 29s-17-10-17-23c0-11 6-17 8-26 5 3 7 8 7 13 5-11 9-23 9-38z" />
      </g>
      <path className="wp-draw__wire" d="M0 150C20 186 44 210 70 206Q80 204 87 197" />
      <path className="wp-draw__pulse" d="M0 150C20 186 44 210 70 206Q80 204 87 197" pathLength={1} />
      <path className="wp-draw__wire" d={`M103 197Q112 204 ${L - 9} 192`} />
      <path className="wp-draw__box" d={`M${L - 9} 178h9v18h-9z`} />
      <g className="wp-draw__spark">
        <path d="M87 197l4-5 3 7 4-8 2 6 3-1" />
        <path d="M87 197l3 5 4-9 3 8 3-6 3 3" />
      </g>
      <g className="wp-draw__fly">
        <path d="M91 188l-6-11M98 187l3-13M88 201l-10 5M102 203l7 8" />
        <path d="M94 187l-1-15M99 190l8-9M90 191l-12-6M97 204l2 8" />
      </g>
      <Wall />
      <path className="wp-draw__hot" d={`M${L} 44v152`} />
    </>
  ),
  load: (
    <>
      <Wall />
      <path className="wp-draw__ferrule" d={`M${R - SKIN} 86h${SKIN}M${R - SKIN} 134h${SKIN}`} />
      <g className="wp-draw__bracket">
        <path className="wp-draw__steel" d={`M${R} 76h4v68h-4zM${R + 4} 84h62v5h-62zM${R + 4} 136L${R + 54} 89`} />
        <path className="wp-draw__steel" d={`M${R + 4} 82h5v8h-5zM${R + 4} 130h5v8h-5z`} />
      </g>
      <g className="wp-draw__weight">
        <path className="wp-draw__steel" d="M216 89v16" />
        <path className="wp-draw__solid wp-draw__solid--yellow" d="M202 105h28v36h-28z" />
      </g>
      <path className="wp-draw__pull" d="M216 152v44M210 189l6 7 6-7" />
      <g className="wp-draw__rings">
        <circle cx={R - 4} cy="86" r="11" />
        <circle cx={R - 4} cy="134" r="11" />
        <circle cx={R - 4} cy="86" r="17" />
        <circle cx={R - 4} cy="134" r="17" />
      </g>
    </>
  ),
}

function drawingOf(id: Comfort): ComponentType<{ t: Progress; on: boolean }> {
  const { figure } = COMFORT_STORIES.find((c) => c.id === id)!
  return function Drawing({ t, on }) {
    const root = useRef<HTMLDivElement>(null)
    useEffect(() => {
      const f = () => root.current?.style.setProperty('--k', t.value.toFixed(4))
      f()
      t.listeners.add(f)
      return () => void t.listeners.delete(f)
    }, [t])
    return (
      <div ref={root} className={`wp-draw ${on ? 'is-on' : ''}`}>
        <svg className={`wp-draw__fig wp-draw__fig--${id}`} viewBox="16 -16 268 240">
          {id === 'sound' && (
            <clipPath id="draw-out">
              <rect x="0" y="-20" width={L} height="260" />
            </clipPath>
          )}
          {FIG[id]}
        </svg>
        <p className="wp-draw__fact">
          <b className="num">{figure.value}</b> {figure.unit}
          <span>{figure.name}</span>
        </p>
      </div>
    )
  }
}

export const COMFORT_DRAWINGS: Record<Comfort, ComponentType<{ t: Progress; on: boolean }>> = {
  thermal: drawingOf('thermal'),
  sound: drawingOf('sound'),
  fire: drawingOf('fire'),
  load: drawingOf('load'),
}
