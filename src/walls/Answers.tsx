import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { damp, prefersReducedMotion, useIsCompact } from '../lib/motion'
import { scrollToY } from '../lib/scroll'
import { Stage3D, LabelProjector, Labels, type LabelSpec } from '../facade/three/Stage3D'
import { createBus } from '../facade/three/kit'
import { smooth, type Progress } from '../facade/progress'
import { StepBar } from '../facade/unitized/StepBar'
import { CurtainScene, zoomAt } from './three/CurtainScene'
import type { Room } from './three/fit'
import { ANSWERS, COMFORTS, type Answer, type Comfort } from './content'
import { RunStations } from '../flooring/RunStations'
import { StepFilm, TrackFilm } from '../facade/films'

/**
 * A smarter approach to wall systems, on yellow, as the Unitized page runs RTARIUM's answers: one pinned screen, the words
 * always in one place on the left (every name two lines, starting on one line), the 3D in the room right of them, a
 * bar along the foot. The client's scene (20 Dec 2026): an industrial building's last insulated curtain walls lifted
 * into place; their fixing, made from behind; then the camera goes through the wall to the concrete inner face, with
 * what is mounted on it and, over it, what it gives: load, thermal comfort, sound comfort and fire safety. The 3D never
 * leaves its room: a close look is cropped to it, and while the camera is in, the room shows its edge.
 */

/** what the inner face gives, each as a plain hairline drawing with a touch of yellow */
const ICONS: Record<Comfort, ReactNode> = {
  // a shelf on the wall, its load on it
  load: (
    <>
      <path d="M5 3v18M5 15h15M5 20l6-5" />
      <path className="wp-comfort__fill" d="M9 8h8v7H9z" />
    </>
  ),
  // a thermometer against the wall
  thermal: (
    <>
      <path d="M14 14.5V5.5a2.5 2.5 0 0 0-5 0v9a4.5 4.5 0 1 0 5 0ZM18 6h3M18 10h3" />
      <circle className="wp-comfort__fill" cx="11.5" cy="18" r="2" />
    </>
  ),
  // sound stopped at the wall
  sound: (
    <>
      <path className="wp-comfort__fill" d="M11 3h4v18h-4z" />
      <path d="M7.5 8.5a5 5 0 0 1 0 7M4.5 6a9 9 0 0 1 0 12M19 11v2" />
    </>
  ),
  // a flame
  fire: (
    <>
      <path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2.5-6.5C10 8 11 9 11.5 10.5 12.5 8.5 12.5 5.5 12 3Z" />
      <path className="wp-comfort__fill" d="M12 20a2.5 2.5 0 0 1-2.5-2.5c0-1.8 1.5-2.3 2.5-4 1 1.7 2.5 2.2 2.5 4A2.5 2.5 0 0 1 12 20Z" />
    </>
  ),
}
function ComfortMark({ id, name }: { id: Comfort; name: string }) {
  return (
    <span className="wp-comfort">
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        {ICONS[id]}
      </svg>
      {name}
    </span>
  )
}

const LABELS: LabelSpec[] = [
  { id: 'lift', anchor: 'c-lift', text: 'One panel, up to 5.8 m', dx: 46, dy: -30 },
  { id: 'bolt', anchor: 'c-bolt', text: 'Stainless L-bracket on a Z purlin, bolted into a cast-in ferrule', dx: 60, dy: -84 },
  { id: 'clean', anchor: 'c-clean', text: 'Nothing shows on the façade', dx: 60, dy: -70 },
  { id: 'section', anchor: 'c-section', text: 'Concrete, core, concrete', dx: 46, dy: -56 },
  ...COMFORTS.map(
    ({ id, name }, i): LabelSpec => ({
      id,
      anchor: `c-${id}`,
      text: <ComfortMark id={id} name={name} />,
      dx: [-40, -50, -46, -40][i],
      dy: [84, -58, -44, 52][i],
    }),
  ),
]
/** each slide's labels, and when each is up (in the slide's own run, 0..1; to the words' going if no end) */
const SHOWN: Record<Answer['id'], [string, number, number?][]> = {
  outside: [['lift', 0.54, 0.86]],
  behind: [
    ['bolt', 0.4, 0.62],
    ['clean', 0.76],
  ],
  inside: [['section', 0.26, 0.4], ...COMFORTS.map(({ id }, i): [string, number] => [id, 0.74 + 0.035 * i])],
}

/** screens of scroll for each slide: the way through the wall the longest */
export const STRETCH = [2.6, 2.6, 4.2]
const RUN = STRETCH.reduce((a, b) => a + b, 0)
const START = STRETCH.map((_, k) => STRETCH.slice(0, k).reduce((a, b) => a + b, 0))
const N = ANSWERS.length

function answerAt(s: number) {
  if (s <= 0) return 0
  for (let k = 0; k < N; k++) if (s < START[k] + STRETCH[k]) return k + (s - START[k]) / STRETCH[k]
  return N - 1e-4
}

function wordsAt(k: number, t: number) {
  const f = t - k
  if (f < 0) return 0
  const inn = k === 0 ? 1 : smooth(0, 0.12, f)
  const out = k === N - 1 ? 0 : smooth(0.88, 0.97, f)
  return inn * (1 - out)
}

function goTo(k: number) {
  const el = document.getElementById('wall-answers')
  if (!el) return
  const s = START[k] + STRETCH[k] * (k === N - 1 ? 0.9 : 0.84)
  scrollToY(el.getBoundingClientRect().top + window.scrollY + s * window.innerHeight)
}

function AnswersWide() {
  const compact = useIsCompact()
  const section = useRef<HTMLElement>(null)
  const words = useRef<(HTMLDivElement | null)[]>([])
  const cells = useRef<(HTMLLIElement | null)[]>([])
  const pin = useRef<HTMLDivElement>(null)
  const roomEl = useRef<HTMLDivElement>(null)
  const edge = useRef<HTMLDivElement>(null)
  const t = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  const bus = useMemo(createBus, [])
  const [step, setStep] = useState(0)
  const [shown, setShown] = useState<string[]>([])
  /** the room the wall keeps to: right of the words to the bar's right, under the title, over the bar */
  const room = useRef<Room>({ x: 0.36, y: 0.2, w: 0.6, h: 0.62 })

  useEffect(() => {
    const measure = () => {
      const p = pin.current?.getBoundingClientRect()
      const w = roomEl.current?.getBoundingClientRect()
      const title = pin.current?.querySelector('.fu-ans__title')?.getBoundingClientRect()
      const bar = pin.current?.querySelector('.fu-bar')?.getBoundingClientRect()
      if (!p || !w || !title || !bar || !p.width || !p.height) return
      if (compact) {
        const y0 = title.bottom + 16
        const y1 = w.top + 8
        room.current = { x: 0.04, y: (y0 - p.top) / p.height, w: 0.92, h: Math.max(0.2, (y1 - y0) / p.height) }
      } else {
        // (a clear margin between the words and the 3D: it never comes up to them)
        const x0 = w.right + Math.max(72, p.width * 0.065)
        const y0 = title.bottom + 28
        const y1 = bar.top - 32
        room.current = { x: (x0 - p.left) / p.width, y: (y0 - p.top) / p.height, w: (bar.right - x0) / p.width, h: (y1 - y0) / p.height }
      }
      // the room's edge, shown while the camera is in close
      const e = edge.current
      if (e) {
        const r = room.current
        e.style.left = `${(r.x * 100).toFixed(3)}%`
        e.style.top = `${(r.y * 100).toFixed(3)}%`
        e.style.width = `${(r.w * 100).toFixed(3)}%`
        e.style.height = `${(r.h * 100).toFixed(3)}%`
      }
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [compact])

  // left as the slab to slab's build is, by the page's stepper (usePageSteps): plays with the scroll going down, never
  // back, its bar playing it to a step; done where its last step has played out
  const done = (START[N - 1] + STRETCH[N - 1] * 0.9) / RUN

  useEffect(() => {
    const el = section.current
    if (!el) return
    const reduced = prefersReducedMotion()
    let raf = 0
    let last = performance.now()
    let p = -1
    const place = () => {
      ANSWERS.forEach((_, k) => {
        const f = p - k
        const w = words.current[k]
        if (w) {
          const vis = wordsAt(k, p)
          w.style.opacity = vis.toFixed(3)
          w.style.visibility = vis > 0.004 ? '' : 'hidden'
          w.toggleAttribute('inert', vis < 0.5)
          if (!reduced) {
            const y = f < 0.5 ? (1 - vis) * 14 : -(1 - vis) * 10
            w.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`
            w.style.filter = vis > 0.995 ? '' : `blur(${((1 - vis) * 5).toFixed(2)}px)`
          }
        }
        const c = cells.current[k]
        if (c) {
          c.style.setProperty('--f', Math.min(1, Math.max(0, f / (k === N - 1 ? 0.9 : 0.84))).toFixed(4))
          c.style.setProperty('--c', (k < N - 1 ? smooth(0.88, 1, f) : 0).toFixed(4))
        }
      })
      edge.current?.style.setProperty('--z', zoomAt(p).toFixed(3))
    }
    const tick = (now: number) => {
      raf = 0
      // held by its controller (`data-held`, the page's stepper): it stays where it stands; and while a step of the bar plays
      // it there, that play has it
      if (seeking || el.hasAttribute('data-held')) return
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
      last = now
      const target = answerAt(-el.getBoundingClientRect().top / window.innerHeight)
      p = p < 0 || reduced ? target : damp(p, target, 6, dt)
      if (Math.abs(p - target) < 1e-4) p = target
      apply()
      if (p !== target) raf = requestAnimationFrame(tick)
    }
    /** everything that follows where the run stands, `p` */
    const apply = () => {
      if (t.value !== p) {
        t.value = p
        t.listeners.forEach((f) => f())
      }
      place()
      const k = Math.min(N - 1, Math.max(0, Math.floor(p)))
      setStep(k)
      // a slide's labels are up while what they name is in view, until its words go
      const f = p - k
      const on = (SHOWN[ANSWERS[k].id] ?? []).filter(([, a, b]) => f > a && f < (b ?? (k === N - 1 ? 2 : 0.86))).map(([id]) => id)
      setShown((s) => (s.join() === on.join() ? s : on))
    }
    // a step of the bar (`run:show`, from the page's stepper): that step played in full, from its own start to its end, in a
    // time of its own, whichever step it was at; `move`: the page goes straight there first
    let seeking = false
    let seekRaf = 0
    const seek = (to: number, at?: number, quick = false) => {
      cancelAnimationFrame(seekRaf)
      const from = at ?? (p < 0 ? to : p)
      if (reduced || Math.abs(to - from) < 1e-4) {
        p = to
        apply()
        return
      }
      // (quick: the last of a step the scroll has all but played, finished in about the time a scroll settles)
      const time = (quick ? Math.min(0.6, 0.25 + 1.5 * Math.abs(to - from)) : Math.min(6, 2.6 + 2.4 * Math.abs(to - from))) * 1000
      const start = performance.now()
      seeking = true
      const frame = (at: number) => {
        const u = Math.min(1, Math.max(0, (at - start) / time))
        p = from + (to - from) * (quick ? 1 - Math.pow(1 - u, 3) : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2)
        apply()
        if (u < 1) seekRaf = requestAnimationFrame(frame)
        else {
          seeking = false
          kick()
        }
      }
      seekRaf = requestAnimationFrame(frame)
    }
    const show = (e: Event) => {
      const { k, move } = (e as CustomEvent<{ k: number; move?: boolean }>).detail
      const s = START[k] + STRETCH[k] * (k === N - 1 ? 0.9 : 0.84)
      if (move) scrollToY(el.getBoundingClientRect().top + window.scrollY + s * window.innerHeight, true)
      // (without `move`, the stepper is saying the scroll has played it to its end: it is eased on from where it stands,
      // never played again from its start)
      seek(answerAt(s), move === undefined ? undefined : k, move === undefined)
    }
    const kick = () => {
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }
    // let go by its controller (`run:release`): straight to where the scroll is, never easing there from where it was held
    const release = () => {
      cancelAnimationFrame(seekRaf)
      seeking = false
      p = -1
      kick()
    }
    el.addEventListener('run:show', show)
    el.addEventListener('run:release', release)
    kick()
    window.addEventListener('scroll', kick, { passive: true })
    window.addEventListener('resize', kick)
    return () => {
      el.removeEventListener('run:show', show)
      el.removeEventListener('run:release', release)
      cancelAnimationFrame(seekRaf)
      window.removeEventListener('scroll', kick)
      window.removeEventListener('resize', kick)
      cancelAnimationFrame(raf)
    }
  }, [t])

  // the labels change with the step, after the frame that moved the scene there: the scene, which draws only when asked,
  // is asked for one more, so the labels it places are the new step's, never the last one's left where they stood
  useEffect(() => {
    t.listeners.forEach((f) => f())
  }, [shown, t])

  return (
    <section data-done={done} ref={section} id="wall-answers" className="fu-ans wp-ans on-yellow" aria-labelledby="wp-answers-title" style={{ '--run': RUN } as CSSProperties}>
      <div ref={pin} className="fu-ans__pin">
        <div className="fu-ans__stage" aria-hidden="true">
          <Stage3D shadows keyLight={false} fallback={<TrackFilm name="wp-answers-wide" t={t} from={0} to={ANSWERS.length} frames={193} />}>
            <CurtainScene t={t} bus={bus} room={room} />
            <LabelProjector bus={bus} bottom={compact ? 300 : 110} />
          </Stage3D>
          <Labels bus={bus} labels={LABELS} shown={shown} />
          <div ref={edge} className="wp-edge" />
        </div>

        <h2 id="wp-answers-title" className="fu-ans__title">
          A smarter approach to wall systems.
        </h2>

        <div ref={roomEl} className="fu-ans__words">
          {ANSWERS.map((a, k) => (
            <div key={a.id} ref={(el) => void (words.current[k] = el)} className="fu-ans__text" style={k ? { opacity: 0, visibility: 'hidden' } : undefined}>
              <h3 className="fu-ans__name">
                {a.head[0]} <br />
                {a.head[1]}
              </h3>
              <p className="fu-ans__line">{a.line}</p>
            </div>
          ))}
        </div>

        <StepBar label="A smarter approach to wall systems" names={ANSWERS.map((a) => a.bar)} step={step} onGo={goTo} cellRef={(k, el) => void (cells.current[k] = el)} hints="run" />
      </div>
    </section>
  )
}

/** a phone: each slide's share of time (RunStations), the wide screen's a little shorter; its zoom in the card; and the
 * room the scene takes there, the whole card */
export const PHONE_STRETCH = STRETCH.map((x) => x / 1.3)
export const PHONE_ZOOM = [0.92, 1.15, 1.35]
export const PHONE_ROOM: { current: Room } = { current: { x: 0, y: 0, w: 1, h: 1 } }

/**
 * a phone: the slides as the Unitized page's answers (RunStations: Stations, the solution's card), each played live in
 * the card, no labels over it (the step's name and line under the card say it), the whole scene inside the card; what
 * the inner face gives stands under the strip, an icon each
 */
export function Answers() {
  return useIsCompact() ? (
    <RunStations
      id="wall-answers"
      title="A smarter approach to wall systems."
      steps={ANSWERS.map((a) => ({ id: a.id, name: a.head.join(' '), line: a.line, labels: [] }))}
      stretch={PHONE_STRETCH}
      labels={LABELS}
      scene={(t, bus) => <CurtainScene t={t} bus={bus} room={PHONE_ROOM} />}
      fallback={(k, turn, ms) => <StepFilm name="wp-answers" k={k} turn={turn} ms={ms} />}
      thumbs="/img/walls/answer-step"
      zoom={PHONE_ZOOM}
      center
      controls
      foot={
        <ul className="wp-comforts" aria-label="What the inner face gives">
          {COMFORTS.map((c) => (
            <li key={c.id}>
              <ComfortMark {...c} />
            </li>
          ))}
        </ul>
      }
    />
  ) : (
    <AnswersWide />
  )
}
