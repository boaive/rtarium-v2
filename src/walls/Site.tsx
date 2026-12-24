import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { Stage3D } from '../facade/three/Stage3D'
import { FollowScroll, sectionY, smooth, type Progress } from '../facade/progress'
import { useLive } from '../facade/unitized/live'
import { prefersReducedMotion } from '../lib/motion'
import { scrollToY } from '../lib/scroll'
import { REPLAY_HINT, StepBar } from '../facade/unitized/StepBar'
import { StepFloor } from '../facade/unitized/StepFloor'
import { SiteScene, STEPS } from './three/SiteScene'
import { SITE } from './content'

/**
 * A smarter approach to wall systems, as the Stud Frame page's On site (owner, 23 Dec 2026): one screen on the warm white
 * page, edge to edge, the title and the bar standing over the scene. The building is a drawing; it comes out of the panel
 * the page opened on, its rails with it; then four steps, a scroll each (owner, 24 Dec 2026): the next panel is lifted on
 * beside it; it is fixed from behind, and the joint sealed; the rest go up round it; and it is finished under a rising scan
 * (SiteScene). The bar along the foot fills each step as it runs and takes you to any of them.
 */

/** the steps along the bar: the stretch of the play each is, and how long it takes (s). Each starts where the last ended */
const PHASES = [
  { from: 0, to: STEPS.hook[1], time: 4.4 },
  { from: STEPS.behind[0], to: STEPS.bead[1], time: 4.8 },
  { from: STEPS.wide[0], to: STEPS.fill[1], time: 3.4 },
  { from: STEPS.fill[1], to: 1, time: 2.4 },
].map((x, i) => ({ ...x, ...SITE.steps[i] }))
const LAST = PHASES.length - 1
/** the page asked on before a step has played out: the rest of it goes by this much quicker */
const HURRY = 2.4

/** the step the play is in at a moment of it (at rest at the end of one: that one) */
export const stepAt = (p: number) => PHASES.reduce((now, ph, i) => (p > ph.from + 0.002 ? i : now), 0)

/**
 * The play, a step a scroll. The section is a screen for each step, its own screen held still all the while (`data-stops`,
 * usePageSteps); as the page sets off down to a step's screen that step is played, on its own clock, and rests there until
 * the page goes on. It never plays back: a scroll up from any of it goes to the opening, the stage as it stands, and once
 * the page is back there it is put to its start, to be played again. `pick`: a step chosen on the bar, played in full from
 * its own start, the page taken to its screen.
 */
function useSiteSteps(section: RefObject<HTMLElement | null>) {
  const progress = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  /** the step it is playing to (-1: not begun), the frame asked for, and when the last was */
  const run = useRef({ goal: -1, raf: 0, last: 0 })
  const set = useCallback(
    (v: number) => {
      if (v === progress.value) return
      progress.value = v
      progress.listeners.forEach((f) => f())
    },
    [progress],
  )
  const play = useCallback(() => {
    const r = run.current
    const tick = (now: number) => {
      r.raf = 0
      const to = r.goal < 0 ? 0 : PHASES[r.goal].to
      const dt = Math.min(0.1, Math.max(0, (now - r.last) / 1000))
      r.last = now
      const at = stepAt(progress.value + 0.003)
      const { from, to: end, time } = PHASES[at]
      set(Math.min(to, progress.value + ((end - from) / time) * (r.goal > at ? HURRY : 1) * dt))
      if (progress.value < to) r.raf = requestAnimationFrame(tick)
    }
    if (prefersReducedMotion()) return set(r.goal < 0 ? 0 : PHASES[r.goal].to)
    if (r.raf) return
    r.last = performance.now()
    r.raf = requestAnimationFrame(tick)
  }, [progress, set])
  useEffect(() => {
    const el = section.current
    if (!el) return
    const r = run.current
    let lastY = -1
    const read = () => {
      const y = window.scrollY
      const vh = window.innerHeight
      const top = el.getBoundingClientRect().top + y
      const down = y >= lastY
      lastY = y
      // all but back at the opening, its panel alone again (the page's first screen): from the start again
      if (y < top * 0.17 && r.goal >= 0) {
        r.goal = -1
        cancelAnimationFrame(r.raf)
        r.raf = 0
        return set(0)
      }
      if (!down || y < top - vh * 0.3) return
      // gone by, out of sight: whole
      if (y >= top + el.offsetHeight - 2) {
        r.goal = LAST
        return set(1)
      }
      // (a step begins as the page sets off for its screen, not as it lands)
      const k = Math.min(LAST, Math.max(0, Math.floor((y - top) / vh + 0.94)))
      if (k <= r.goal) return
      r.goal = k
      play()
    }
    read()
    window.addEventListener('scroll', read, { passive: true })
    window.addEventListener('resize', read)
    return () => {
      window.removeEventListener('scroll', read)
      window.removeEventListener('resize', read)
      cancelAnimationFrame(r.raf)
      r.raf = 0
    }
  }, [section, play, set])
  const pick = useCallback(
    (k: number) => {
      const el = section.current
      if (!el) return
      run.current.goal = k
      set(PHASES[k].from)
      play()
      scrollToY(sectionY(el, k / LAST))
    },
    [section, play, set],
  )
  return [progress, pick] as const
}

/** a wide screen's: the words and the bar, over the stage the page's opening shares with it (Opening.tsx), which it plays (`t`) */
export function SiteWide({ onPlay }: { onPlay: (t: Progress) => void }) {
  const section = useRef<HTMLElement>(null)
  const [progress, pick] = useSiteSteps(section)
  const cells = useRef<(HTMLLIElement | null)[]>([])
  const [step, setStep] = useState(0)
  /** played to its end: its bar says its steps can be picked to be seen again */
  const [ended, setEnded] = useState(false)
  /** the scene seen close: the words under the title stand aside */
  const [quiet, setQuiet] = useState(false)
  useEffect(() => onPlay(progress), [onPlay, progress])
  useEffect(() => {
    const paint = () => {
      const p = progress.value
      setEnded(p >= 0.995)
      setQuiet(p > STEPS.lift[0] + 0.03 && p < STEPS.finish[0] + 0.03)
      PHASES.forEach((ph, i) => {
        const el = cells.current[i]
        if (!el) return
        el.style.setProperty('--f', smooth(ph.from, ph.to, p).toFixed(4))
        // (a step closes to its number as the next one starts)
        el.style.setProperty('--c', (i < LAST ? smooth(ph.to + 0.002, ph.to + 0.03, p) : 0).toFixed(4))
      })
      setStep(stepAt(p))
    }
    paint()
    progress.listeners.add(paint)
    return () => void progress.listeners.delete(paint)
  }, [progress])
  /** past the section: from its last screen, which looks the same, so the way out is one screen from any of its steps */
  const past = () => {
    const el = section.current
    if (!el) return
    const end = sectionY(el, 1)
    if (window.scrollY < end) scrollToY(end, true)
    scrollToY(end + window.innerHeight)
  }
  return (
    <section
      ref={section}
      id="wall-site"
      className="fu-hang wp-site on-light"
      aria-labelledby="wp-site-title"
      data-stops={PHASES.map((_, i) => (i / LAST).toFixed(5)).join(',')}
      data-no-top=""
      data-leap-back=""
      style={{ '--run': PHASES.length } as CSSProperties}
    >
      <div className="fu-hang__pin">
        <div className="wp-site__words">
          <h2 id="wp-site-title" className="fu-hang__title">
            {SITE.title}
          </h2>
          <p className={`wp-site__lede ${quiet ? 'is-quiet' : ''}`}>{SITE.lede}</p>
        </div>
        <StepBar label="How an insulated curtain wall goes onto the building" names={PHASES.map((ph) => ph.name)} step={step} onGo={pick} onSkip={past} cellRef={(i, el) => void (cells.current[i] = el)} hint={ended ? REPLAY_HINT : null} />
      </div>
    </section>
  )
}

/**
 * a phone: each step played out from where the last left off, as long as the wide screen's, then held a moment; before the
 * first, the hall comes out of the panel its opening left standing (a wide screen does this as it is scrolled)
 */
const HOLD_MS = 700
const FLOW_MS = 2100
const STEP_MS = PHASES.map((ph, i) => ph.time * 1000 + HOLD_MS + (i ? 0 : FLOW_MS))

function SiteLive({ k, turn, section }: { k: number; turn: number; section: RefObject<HTMLElement | null> }) {
  const progress = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  const open = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  const live = useLive(section)
  useEffect(() => {
    const show = (o: number, p: number) => {
      open.value = o
      progress.value = p
      for (const x of [open, progress]) x.listeners.forEach((f) => f())
    }
    const to = PHASES[k].to
    if (prefersReducedMotion()) return show(1, to)
    // (not on the screen yet: the panel alone, as the opening left it)
    if (k === 0 && turn === 0) return show(0, 0)
    // (back to the start as it comes round; on from where it is otherwise)
    const from = k === 0 ? 0 : progress.value
    const flow = k === 0 ? FLOW_MS : 0
    const ms = Math.max(400, STEP_MS[k] - HOLD_MS - flow)
    const t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const o = flow ? Math.min(1, (now - t0) / flow) : 1
      const u = Math.min(1, Math.max(0, (now - t0 - flow) / ms))
      show(o * (2 - o), from + (to - from) * u)
      if (u < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [k, turn, progress, open])
  return (
    <div className="fsf__live" aria-hidden="true">
      <Stage3D shadows keyLight={false} fallback={<img className="wp-site__still" src={`/img/walls/site-step-${k + 1}.webp`} alt="" />}>
        <SiteScene t={progress} open={open} live={live} />
        <FollowScroll progress={progress} />
      </Stage3D>
    </div>
  )
}

/** a phone: as the Stud Frame page's (StepFloor), the four steps on a floor, playing themselves one after another, the scene live */
export function SiteStations() {
  const section = useRef<HTMLElement>(null)
  return (
    <StepFloor
      scene={(k, turn) => <SiteLive k={k} turn={turn} section={section} />}
      once
      sectionRef={section}
      id="wall-site"
      title={SITE.title}
      kicker={['On site', 'Installation']}
      sub="Four steps, crane to finish"
      items={PHASES.map((ph, i) => ({ name: ph.name, line: ph.line, clip: '', ms: STEP_MS[i] }))}
    />
  )
}
