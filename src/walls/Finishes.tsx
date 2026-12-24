import { useEffect, useId, useRef, useState } from 'react'
import { useInView } from '../facade/Story'
import { useLive } from '../facade/unitized/live'
import { Stage3D } from '../facade/three/Stage3D'
import { Asleep } from './three/Asleep'
import { FinishLight, FinishPanel, FinishView, type Place } from './three/FinishPanel'
import { usePanelSheet } from './Panels'
import { prefersReducedMotion } from '../lib/motion'
import { FINISHES } from './content'

/**
 * Plain or decorative, on black, as Home sets its three elements (TechSpace; owner, 21 Dec 2026): the two halves of the
 * line on a diagonal, each on its yellow slab, the brochure's panel between them, one of it; bottom left, what it is, the
 * finish to choose, and the way to the technical details. The panel turns from the one finish to the other from its foot
 * up (owner, 23 Dec 2026: FinishPanel), and is seen close by as it does: its scene is the whole screen, behind the words,
 * the panel at rest in its own place there (`.wp-two__slot`). A phone: the same, one under another, the scene in its own
 * box. Where there is no 3D, a still of each finish, the one chosen coming up over the other the same way.
 */

/** with no 3D: the panel in each finish, on one spot; a change comes up from its foot (not on arriving: `turned`), seen
 * close by as it does, as the 3D is: down to its foot, up its face, and back */
function Stills({ picked }: { picked: string }) {
  const [first] = useState(picked)
  const [turned, setTurned] = useState(false)
  if (!turned && picked !== first) setTurned(true)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!turned || prefersReducedMotion()) return
    const close = box.current?.animate([{ transform: 'none' }, { transform: 'translateY(66%) scale(2.6)', offset: 0.27 }, { transform: 'translateY(-66%) scale(2.6)', offset: 0.74 }, { transform: 'none' }].map((k) => ({ ...k, easing: 'ease-in-out' })), 4600)
    return () => close?.cancel()
  }, [picked, turned])
  return (
    <div ref={box} className="wp-two__slot">
      {FINISHES.finishes.map((f) => (
        <img key={f.id} className={`wp-two__still ${f.id === picked ? 'is-on' : ''} ${turned ? 'is-turned' : ''}`} src={`/img/walls/finish-${f.id}.webp`} alt="" />
      ))}
    </div>
  )
}

export function Finishes() {
  const section = useRef<HTMLElement>(null)
  const live = useLive(section)
  const [ref, inView] = useInView<HTMLDivElement>('0px 0px -30% 0px')
  const [picked, setPicked] = useState('decorative')
  const finish = FINISHES.finishes.find((f) => f.id === picked) ?? FINISHES.finishes[0]
  const label = useId()
  /** how far through a change the panel is (0..1), and where it stands in the scene at rest */
  const change = useRef(1)
  const slot = useRef<HTMLDivElement>(null)
  const place = useRef<Place | null>(null)
  const dusk = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = slot.current
    if (!el) return
    // (a phone: none, the panel stands in the middle of the scene's own box)
    const read = () => void (place.current = el.offsetWidth ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null)
    read()
    const sized = new ResizeObserver(read)
    sized.observe(el)
    return () => sized.disconnect()
  }, [])
  const [sheet, openSheet] = usePanelSheet(100)
  return (
    <section ref={section} id="finishes" className="wp-two on-black" aria-labelledby="wp-two-title">
      <div ref={ref} className={`wp-two__in ${inView ? 'is-in' : ''}`}>
        <h2 id="wp-two-title" className="wp-two__a">
          <span>{FINISHES.title}</span>
        </h2>
        <div className="wp-two__stage" aria-hidden="true">
          <Stage3D keyLight={false} fallback={<Stills picked={picked} />}>
            <FinishPanel decorative={picked === 'decorative'} change={change} />
            <FinishView change={change} place={place} dusk={dusk} live={live} />
            <FinishLight change={change} live={live} />
            <Asleep />
          </Stage3D>
          <div ref={slot} className="wp-two__slot" />
          <div ref={dusk} className="wp-two__dusk" />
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
