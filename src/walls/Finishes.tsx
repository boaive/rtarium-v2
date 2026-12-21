import { useId, useMemo, useRef, useState } from 'react'
import { useIsCompact } from '../lib/motion'
import { useInView } from '../facade/Story'
import { useLive } from '../facade/unitized/live'
import { Stage3D, LabelProjector, Labels, MovingKeyLight, type LabelSpec } from '../facade/three/Stage3D'
import { createBus } from '../facade/three/kit'
import { CellRig, type CellShot } from '../facade/three/CellRig'
import { FinishStack, STACK_SIZE, STACK_TARGET } from './three/FinishStack'
import { usePanelSheet } from './Panels'
import { FINISHES } from './content'

/**
 * Plain or decorative, on black, as Home sets its three elements (TechSpace; owner, 21 Dec 2026): the two halves of the
 * line on a diagonal, each on its yellow slab, the panel pulled apart between them; bottom left, what it is, the finish to
 * choose (the outer skin takes it: FinishStack), and the way to the technical details. A phone: the same, one under
 * another. Where there is no 3D, a still of whichever finish is chosen.
 */

const SHOT: CellShot = { target: STACK_TARGET, azim: 33, elev: 27, zoom: 1, sway: 5 }
const KEY: [number, number, number] = [-3.5, 8, 5]

export function Finishes() {
  const compact = useIsCompact()
  const section = useRef<HTMLElement>(null)
  const live = useLive(section)
  const [ref, inView] = useInView<HTMLDivElement>('0px 0px -30% 0px')
  const [picked, setPicked] = useState('decorative')
  const finish = FINISHES.finishes.find((f) => f.id === picked) ?? FINISHES.finishes[0]
  const label = useId()
  const bus = useMemo(createBus, [])
  const shot = useMemo(() => () => SHOT, [])
  const [sheet, openSheet] = usePanelSheet(100)
  const labels = useMemo<LabelSpec[]>(
    () => [
      { id: 'plain', anchor: 'f-top', text: FINISHES.finishes[0].name, dx: compact ? 14 : 34, dy: compact ? -44 : -74 },
      { id: 'decorative', anchor: 'f-top', text: FINISHES.finishes[1].name, dx: compact ? 14 : 34, dy: compact ? -44 : -74 },
      { id: 'mesh', anchor: 'f-mesh', text: FINISHES.parts.mesh, dx: compact ? -20 : 48, dy: compact ? -48 : -40 },
      { id: 'core', anchor: 'f-core', text: FINISHES.parts.core, dx: compact ? 24 : -56, dy: compact ? 58 : 66 },
      { id: 'inner', anchor: 'f-inner', text: FINISHES.parts.inner, dx: compact ? 14 : 52, dy: compact ? 44 : 52 },
    ],
    [compact],
  )
  const shown = inView ? [picked, 'mesh', 'core', 'inner'] : []
  return (
    <section ref={section} id="finishes" className="wp-two on-black" aria-labelledby="wp-two-title">
      <div ref={ref} className={`wp-two__in ${inView ? 'is-in' : ''}`}>
        <h2 id="wp-two-title" className="wp-two__a">
          <span>{FINISHES.title}</span>
        </h2>
        <div className="wp-two__stage" aria-hidden="true">
          <Stage3D shadows keyLight={false} fallback={<img className="wp-two__still" src={`/img/walls/finish-${picked}.webp`} alt="" />}>
            <CellRig shotAt={shot} size={STACK_SIZE} live={live} />
            <MovingKeyLight focus={STACK_TARGET} reach={1.5} offset={KEY} />
            <FinishStack decorative={picked === 'decorative'} open={inView} bus={bus} />
            <LabelProjector bus={bus} bottom={8} top={8} />
          </Stage3D>
          <Labels key={compact ? 'narrow' : 'wide'} bus={bus} labels={labels} shown={shown} />
        </div>
        <p className="wp-two__b">
          <span>{FINISHES.answer}</span>
        </p>
        <div className="wp-two__more">
          <p className="wp-two__lead">{FINISHES.line}</p>
          <div className="system__thick">
            <span id={label} className="system__thick-label">
              {FINISHES.choose}
            </span>
            <div className="system__seg wp-two__seg" role="group" aria-labelledby={label}>
              {FINISHES.finishes.map((f) => (
                <button key={f.id} type="button" className="system__seg-btn" aria-pressed={picked === f.id} onClick={() => setPicked(f.id)}>
                  {f.short}
                </button>
              ))}
            </div>
            <p className="wp-two__said" aria-live="polite">
              {finish.line}
            </p>
          </div>
          <div className="system__cta">
            <button type="button" className="explore explore--line" onClick={openSheet}>
              <span className="explore__label">View all technical details</span>
              <span className="explore__cell" aria-hidden="true">
                <svg viewBox="0 0 20 20" width="20" height="20">
                  <path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </span>
            </button>
          </div>
        </div>
      </div>
      {sheet}
    </section>
  )
}
