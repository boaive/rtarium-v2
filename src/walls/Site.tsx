import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Stage3D } from '../facade/three/Stage3D'
import { FollowScroll, smooth, usePlay, type Progress } from '../facade/progress'
import { useLive } from '../facade/unitized/live'
import { REPLAY_HINT, StepBar } from '../facade/unitized/StepBar'
import { StepFloor } from '../facade/unitized/StepFloor'
import { SiteScene, STEPS } from './three/SiteScene'
import { SITE } from './content'

/**
 * A smarter approach to wall systems, as the Stud Frame page's On site (owner, 23 Dec 2026): one screen on the warm white
 * page, edge to edge, the title and the bar standing over the scene, played on one scroll. The building is a drawing; the
 * panel the page opened on is lifted onto it, fixed from behind and sealed, the rest go up round it, and it is finished
 * under a rising scan (SiteScene). The bar along the foot fills each step as it runs and takes you to any of them.
 */

/** the steps along the bar; each starts once the one before has played out, so the bar never runs ahead of the scene */
const PHASES = [
  { from: 0, to: STEPS.rails[1] },
  { from: STEPS.lift[0], to: STEPS.hook[1] },
  { from: STEPS.behind[0] + 0.03, to: STEPS.screw[1] },
  { from: STEPS.bead[0] - 0.02, to: STEPS.bead[1] },
  { from: STEPS.fill[0] + 0.005, to: STEPS.fill[1] },
  { from: STEPS.finish[0] + 0.01, to: STEPS.out[1] },
].map((x, i) => ({ ...x, ...SITE.steps[i] }))
/** seconds for the whole of it */
const PLAY = 16
/** where each step of the bar takes you: played out, and a hair on, but never into the next */
const HOLDS = PHASES.map((ph, i) => (i === PHASES.length - 1 ? 1 : Math.min(ph.to + 0.006, PHASES[i + 1].from - 0.012)))

/** the step the bar is on at a moment of the play */
export const stepAt = (p: number) => PHASES.reduce((now, ph, i) => (p >= ph.from - 0.01 ? i : now), 0)

/** a wide screen's: the words and the bar, over the stage the page's opening shares with it (Opening.tsx), which it plays (`t`) */
export function SiteWide({ onPlay }: { onPlay: (t: Progress) => void }) {
  const section = useRef<HTMLElement>(null)
  const [progress, seek] = usePlay(section, PLAY)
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
        const next = PHASES[i + 1]
        el.style.setProperty('--c', (next ? smooth(next.from - 0.01, next.from + 0.02, p) : 0).toFixed(4))
      })
      setStep(stepAt(p))
    }
    paint()
    progress.listeners.add(paint)
    return () => void progress.listeners.delete(paint)
  }, [progress])
  return (
    <section ref={section} id="wall-site" className="fu-hang wp-site on-light" aria-labelledby="wp-site-title">
      <div className="fu-hang__pin">
        <div className="wp-site__words">
          <h2 id="wp-site-title" className="fu-hang__title">
            {SITE.title}
          </h2>
          <p className={`wp-site__lede ${quiet ? 'is-quiet' : ''}`}>{SITE.lede}</p>
        </div>
        <StepBar label="How an insulated curtain wall goes onto the building" names={PHASES.map((ph) => ph.name)} step={step} onGo={(i) => seek(HOLDS[i], i ? HOLDS[i - 1] : 0)} cellRef={(i, el) => void (cells.current[i] = el)} hint={ended ? REPLAY_HINT : null} />
      </div>
    </section>
  )
}

/** a phone: each step played out from where the last left off, over its share of the wide screen's play, then held a moment */
const HOLD_MS = 700
const STEP_MS = PHASES.map((ph, i) => Math.round((ph.to - (i ? PHASES[i - 1].to : 0)) * PLAY * 1000 + HOLD_MS))

function SiteLive({ k, turn, section }: { k: number; turn: number; section: RefObject<HTMLElement | null> }) {
  const progress = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  const live = useLive(section)
  useEffect(() => {
    // (back to the start as it comes round; on from where it is otherwise)
    const from = k === 0 ? 0 : progress.value
    const to = PHASES[k].to
    const ms = Math.max(400, STEP_MS[k] - HOLD_MS)
    const t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const u = Math.min(1, (now - t0) / ms)
      progress.value = from + (to - from) * u
      progress.listeners.forEach((f) => f())
      if (u < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [k, turn, progress])
  return (
    <div className="fsf__live" aria-hidden="true">
      <Stage3D shadows keyLight={false} fallback={<img className="wp-site__still" src={`/img/walls/site-step-${k + 1}.webp`} alt="" />}>
        <SiteScene t={progress} live={live} />
        <FollowScroll progress={progress} />
      </Stage3D>
    </div>
  )
}

/** a phone: as the Stud Frame page's (StepFloor), the six steps on a floor, playing themselves one after another, the scene live */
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
      sub="Six steps, rails to finish"
      items={PHASES.map((ph, i) => ({ name: ph.name, line: ph.line, clip: '', ms: STEP_MS[i] }))}
    />
  )
}
