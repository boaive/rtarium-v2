import { useMemo, useRef } from 'react'
import { useIsCompact } from '../lib/motion'
import { useLive } from '../facade/unitized/live'
import { Stage3D, MovingKeyLight } from '../facade/three/Stage3D'
import { CellRig, type CellShot } from '../facade/three/CellRig'
import { SIZES_SIZE, SIZES_TARGET, SizesScene } from './three/SizesScene'
import { PAIRED, SIZES } from './content'

/** from the front, a little above: the three pieces' cut edges towards the camera */
const SIZES_SHOT: CellShot = { target: SIZES_TARGET, azim: 8, elev: 14, zoom: 1, sway: 4 }

/** the panel's size as the brochure draws it: the panel upright, its length and width dimensioned, a 1.8 m person beside it */
function ScaleFigure() {
  const k = 34
  const base = 222
  const x0 = 62
  const h = PAIRED.length * k
  const w = PAIRED.width * k
  const ph = 1.8 * k
  const px = x0 + w + 46
  return (
    <svg className="wp-size__fig" viewBox="0 0 214 262" role="img" aria-label={`An insulated panel ${PAIRED.length} m long and ${PAIRED.width} m wide, beside a 1.8 m person`}>
      <rect x={x0} y={base - h} width={w} height={h} className="wp-size__panel" />
      {/* the length */}
      <line x1={x0 - 14} y1={base - h} x2={x0 - 14} y2={base} className="wp-size__dim" />
      <line x1={x0 - 19} y1={base - h} x2={x0 - 9} y2={base - h} className="wp-size__dim" />
      <text x={x0 - 18} y={base - h / 2} className="wp-size__num" textAnchor="end" dominantBaseline="middle">
        {PAIRED.length} m
      </text>
      {/* the width */}
      <line x1={x0} y1={base + 12} x2={x0 + w} y2={base + 12} className="wp-size__dim" />
      <line x1={x0} y1={base + 8} x2={x0} y2={base + 16} className="wp-size__dim" />
      <line x1={x0 + w} y1={base + 8} x2={x0 + w} y2={base + 16} className="wp-size__dim" />
      <text x={x0 + w / 2} y={base + 23} className="wp-size__small" textAnchor="middle" dominantBaseline="hanging">
        {PAIRED.width} m
      </text>
      {/* the person, 1.8 m */}
      <g className="wp-size__person" transform={`translate(${px} ${base - ph})`}>
        <circle cx="0" cy={ph * 0.07} r={ph * 0.065} />
        <rect x={-ph * 0.085} y={ph * 0.155} width={ph * 0.17} height={ph * 0.4} rx="1.5" />
        <rect x={-ph * 0.075} y={ph * 0.54} width={ph * 0.065} height={ph * 0.46} />
        <rect x={ph * 0.01} y={ph * 0.54} width={ph * 0.065} height={ph * 0.46} />
      </g>
      <text x={px} y={base - ph - 8} className="wp-size__small" textAnchor="middle">
        1.8 m
      </text>
      <line x1={x0 - 30} y1={base} x2={210} y2={base} className="wp-size__ground" />
    </svg>
  )
}

/**
 * Slim insulated walls, on yellow: the brochure's heading; in a black box, its three cut pieces, 50, 75 and 100 mm, each
 * numbered under it; beside it, the panel's size against a person. Where there is no 3D, a still of the pieces.
 */
export function Sizes() {
  const section = useRef<HTMLElement>(null)
  const live = useLive(section)
  // (a phone: a picture of it. A phone's browser keeps eight live scenes, and this one hardly moves)
  const compact = useIsCompact()
  const still = <img className="wp-fin__still" src="/img/walls/sizes.webp" alt="" loading="lazy" />
  const shot = useMemo(() => () => SIZES_SHOT, [])
  return (
    <section ref={section} id="sizes" className="wp-size on-yellow" aria-labelledby="wp-size-title">
      <h2 id="wp-size-title" className="wp-h wp-size__title">
        {SIZES.title[0]} <span>{SIZES.title[1]}</span>
      </h2>
      <div className="wp-size__grid">
        <figure className="wp-made__box wp-size__box">
          {compact ? still : (
            <Stage3D shadows keyLight={false} fallback={still}>
              <CellRig shotAt={shot} size={SIZES_SIZE} live={live} />
              <MovingKeyLight focus={SIZES_TARGET} reach={0.8} offset={[5, 7, 6]} />
              <SizesScene />
            </Stage3D>
          )}
          <figcaption className="wp-size__thicks">
            {SIZES.thicks.map((t) => (
              <span key={t}>
                <strong>{t}</strong> mm
              </span>
            ))}
          </figcaption>
        </figure>
        <div className="wp-size__side">
          <p className="wp-lede">{SIZES.line}</p>
          <ScaleFigure />
          <p className="wp-size__name">{SIZES.size.name}</p>
          <p className="wp-size__line">{SIZES.size.line}</p>
        </div>
      </div>
    </section>
  )
}
