import { RunStations } from '../flooring/RunStations'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { prefersReducedMotion, useIsCompact } from '../lib/motion'
import { scrollToY } from '../lib/scroll'
import { Stage3D, LabelProjector, Labels, type LabelSpec } from '../facade/three/Stage3D'
import { createBus } from '../facade/three/kit'
import { sectionY, type Progress } from '../facade/progress'
import { useCornerBox, useLive } from '../facade/unitized/live'
import { HintTag, StepBar, type Hint } from '../facade/unitized/StepBar'
import { ORDER100, ORDER30, PieceStage, RUN_AT, STILL100, STILL30 } from './three/PieceStage'
import type { Room } from './three/fit'
import { Loupe } from './three/Loupe'
import { Block, Figures, Sheet, Steps, useSheet } from './Sheet'
import { PanelPlan, Section100, Section30, TiePlate } from './Diagrams'
import { PAIRED, REVIEW, SOLID } from './content'
import { StepFilm, TrackFilm } from '../facade/films'

/**
 * The panels, on yellow, pinned for one scroll, in the format of the Unitized page's six layers: on the left the panel's
 * name, the part picked in words, and the way to its technical sheet; on the right the panel in a black studio box, its
 * parts numbered in a row over it and a row under it, clear of the model; under them both, the panel's parts on a bar to
 * pick from.
 *
 * One section a panel (`which`): the insulated curtain wall, opened as its three layers (3-in-1: outside, core, inside),
 * and the solid panel, as its six parts. It comes in whole, then opens on its own clock, slowly: the burst, every part in
 * view. A part picked, on the bar or by its number, is the one seen, the rest faded back (the insulated panel turns about
 * for its inner face); picked again, they are all seen. The first scroll on closes it up whole, the next goes on to the
 * next section, and not before it has closed; back up, the same the other way: whole, opened, the section before. On a
 * phone there is no run: the panel rests opened, its parts in a list.
 */

/** the word in the box: what can be done with the burst */
const PICK: Record<Which, Hint> = { 30: { text: 'Pick a part to see it alone', icon: 'pick' }, 100: { text: 'Pick a layer to see it alone', icon: 'pick' } }
const ALL: Record<Which, Hint> = { 30: { text: 'Pick it again to see every part', icon: 'pick' }, 100: { text: 'Pick it again to see all three', icon: 'pick' } }

interface Part {
  /** the model's anchor */
  id: string
  name: string
  /** its name along the bar */
  short: string
  value: string
  /** its headline, while it is picked */
  head: string
  /** a line on what it is, under its headline */
  about: string
  /** which row its number stands in: over the panel (a layer, numbered at its top edge) or under it (what is in a layer) */
  row: 'top' | 'foot'
}
export const PARTS30: Part[] = [
  { id: 'pp-cover', name: 'Cover, inner face', short: 'Inner cover', head: 'Covered inside, 7.5\u00a0mm.', about: 'Concrete over the mesh on the inside face.', value: '7.5\u00a0mm', row: 'top' },
  { id: 'pp-tie', name: 'Tie hole, to lift by', short: 'Tie hole', head: 'Lifted by its tie hole.', about: 'A 20\u00a0mm hole through the panel, to lift and place it by.', value: '20\u00a0mm', row: 'foot' },
  { id: 'pp-ferrule', name: 'Ferrule inserts, for fixing', short: 'Ferrules', head: 'Fixed by M8 ferrules.', about: 'Inserts cast in at set intervals: the panel is fixed by them.', value: 'M8', row: 'foot' },
  { id: 'pp-zone', name: 'RTARIUM, 3D basalt mesh', short: 'RTARIUM', head: 'RTARIUM at its heart.', about: 'A 15\u00a0mm 3D basalt mesh, its two faces held apart by fibres.', value: '15\u00a0mm', row: 'top' },
  { id: 'pp-grp', name: 'GRP grid: 4 rods 120\u00a0mm apart, across every 600', short: 'GRP grid', head: 'A GRP grid, 3\u00a0mm.', about: 'Four rods 120\u00a0mm apart, and across every 600\u00a0mm.', value: '3\u00a0mm', row: 'foot' },
  { id: 'pp-back', name: 'Cover, outer face', short: 'Outer cover', head: 'Covered outside, 7.5\u00a0mm.', about: 'Concrete over the mesh on the outside face.', value: '7.5\u00a0mm', row: 'top' },
]
export const PARTS100: Part[] = [
  { id: 'pp-outer', name: 'Outside: the decorative finish', short: 'Outside', head: 'Decorative finish outside.', about: 'Textures and finishes in the façade you want.', value: '15\u00a0mm', row: 'top' },
  { id: 'pp-core', name: 'The insulated core', short: 'Core', head: 'Insulated core.', about: 'Keeps heat out and cool in.', value: '70\u00a0mm', row: 'top' },
  { id: 'pp-inner7', name: 'Inside: blind-mountable concrete', short: 'Inside', head: 'Blind-mountable concrete inside.', about: 'Shelves, fixtures, equipment and services mount to the inner face with no visible fixings from the front.', value: '15\u00a0mm', row: 'top' },
]
// (the projector's rows read only the side a number is set to: over its point, or under it)
const label = (prefix: string) => (p: Part, i: number): LabelSpec => ({ id: `${prefix}${i}`, anchor: p.id, text: null, num: i + 1, dx: 0, dy: p.row === 'top' ? -30 : 30 })
const LABELS: LabelSpec[] = [...PARTS30.map(label('a')), ...PARTS100.map(label('b'))]
// (the lists' order is the model's)
if (import.meta.env.DEV && (PARTS30.some((p, i) => p.id !== ORDER30[i]) || PARTS100.some((p, i) => p.id !== ORDER100[i]))) console.warn("Panels: the parts lists are out of the model's order")

type Which = 30 | 100
/** the insulated panel, whole, on the model's sequence */
const WHOLE100 = RUN_AT.join[1] + 0.004
/** The panel's story, 0..2: 0 whole as it comes in, 1 opened, 2 closed up whole. The model's sequence (`t`) at a point of it. */
export const tAt = (which: Which, s: number) => {
  if (s <= 1) {
    const a = Math.max(0, s)
    return which === 30 ? STILL30 * a : WHOLE100 + (STILL100 - WHOLE100) * a
  }
  const [c0, c1] = which === 30 ? RUN_AT.close30 : RUN_AT.close100
  return c0 + (c1 - c0) * Math.min(1, s - 1)
}
/** how long, on its own clock (s): the panel opening; closing up, or opening again */
export const OPEN_S: Record<Which, number> = { 30: 2.4, 100: 2.6 }
export const CLOSE_S = 1.5
/** eased at both ends over `k` of the way, steady between, so a long change keeps one pace */
const glide = (u: number, k = 0.24) => {
  const v = 1 / (1 - k)
  if (u <= 0) return 0
  if (u >= 1) return 1
  if (u < k) return (v / (2 * k)) * u * u
  if (u > 1 - k) return 1 - (v / (2 * k)) * (1 - u) * (1 - u)
  return v * (u - k / 2)
}
/** what its parts are called, all together */
const PARTS_ARE: Record<Which, string> = { 30: 'parts', 100: 'layers' }
/** the words before a part is picked, and after it has closed, the panel whole */
const WORDS: Record<Which, Record<'intro' | 'whole', { head: string; about: string }>> = {
  30: {
    intro: { head: 'Six parts, 30\u00a0mm thin.', about: 'The panel opened, every part in view.' },
    whole: { head: 'One solid panel, whole.', about: 'All six parts, cast as one 30\u00a0mm panel.' },
  },
  100: {
    intro: { head: 'Three layers, 100\u00a0mm.', about: 'Exterior finish, insulation and interior wall, opened out.' },
    whole: { head: 'One panel, whole.', about: 'Exterior finish, insulation and interior wall in a single factory-made element.' },
  },
}

/** the panel's technical sheet, its diagrams large, and the way to open it (the wide screen's and a phone's) */
export function usePanelSheet(which: Which) {
  const [sheet, openSheet] = useSheet()
  // (the technical sheet, its diagrams large: made again only when its panel or its dialog changes, never on each step)
  const sheetEl = useMemo(
    () =>
      which === 30 ? (
        <Sheet dialog={sheet} kicker="Technical details" title={`Solid wall panel, ${SOLID.thick} mm`}>
          <div className="wp-sheet__grid">
            <Block label="Section">
              <Section30 />
            </Block>
            <div className="wp-sheet__side">
              <Block label="Panel construction">
                <Steps items={SOLID.construction} />
              </Block>
              <Block label="Panel dimensions">
                <Figures rows={SOLID.dimensions} />
              </Block>
              <Block label="Panel dynamics">
                <Figures rows={SOLID.dynamics} />
              </Block>
            </div>
            <Block label="Plan: GRP grid, ferrules, tie holes" wide>
              <PanelPlan kind="solid" />
            </Block>
          </div>
        </Sheet>
      ) : (
        <Sheet dialog={sheet} kicker="Technical details" title={`${PAIRED.name}, ${PAIRED.thick} mm`} review={REVIEW.core}>
          <div className="wp-sheet__grid">
            <Block label="Section">
              <Section100 />
            </Block>
            <div className="wp-sheet__side">
              <Block label="Panel construction">
                <Steps items={PAIRED.construction} />
              </Block>
              <Block label="Panel dimensions">
                <Figures rows={PAIRED.dimensions} />
              </Block>
              <Block label="Panel dynamics">
                <Figures rows={PAIRED.dynamics} />
              </Block>
            </div>
            <Block label="Plan: tie-clips, ferrules, tie holes" wide>
              <PanelPlan kind="insulated" />
            </Block>
            <Block label="GI tie-clip" wide>
              <TiePlate />
            </Block>
          </div>
        </Sheet>
      ),
    [which, sheet],
  )
  return [sheetEl, openSheet] as const
}

export function Panels({ which }: { which: Which }) {
  return useIsCompact() ? <PanelsPhone which={which} /> : <PanelsWide which={which} />
}

/**
 * A phone: the panel as Wall Panels' answers are (RunStations: the solution's card), on white: the panel's name, the step's
 * name and its line, the panel in a light card, the bar, the count with pause, back and on, and a still a step along the
 * strip; the technical sheet's way under it. Its steps: the panel opened, each part seen alone, the panel closed up whole.
 * It plays through once by itself; a step picked by hand is held on.
 */
function PanelsPhone({ which }: { which: Which }) {
  const parts = which === 30 ? PARTS30 : PARTS100
  const panel = which === 30 ? SOLID : PAIRED
  const n = parts.length
  const [sheetEl, openSheet] = usePanelSheet(which)
  const steps = useMemo(
    () => [
      { id: 'open', name: WORDS[which].intro.head, line: WORDS[which].intro.about, labels: [] },
      ...parts.map((p) => ({ id: p.id, name: p.head, line: p.about, labels: [] })),
      { id: 'whole', name: WORDS[which].whole.head, line: WORDS[which].whole.about, labels: [] },
    ],
    [which, parts],
  )
  // (the opening the longest; each part a short hold)
  const stretch = useMemo(() => [OPEN_S[which] / 1.6, ...parts.map(() => 0.9), CLOSE_S / 1.4], [which, parts])
  return (
    <>
      <RunStations
        id={which === 30 ? 'panels' : 'panels-sip'}
        title={which === 30 ? `${panel.name}.` : '3-in-1.'}
        steps={steps}
        stretch={stretch}
        labels={NO_LABELS}
        scene={(t, bus, room, live) => <PanelRun which={which} n={n} parts={parts} t={t} bus={bus} room={room as { current: Room }} live={live} />}
        fallback={(k, turn, ms) => <StepFilm name={`wp-panel${which}`} k={k} turn={turn} ms={ms} />}
        zoom={steps.map(() => 1.35)}
        keyLight={false}
        thumbs={`/img/walls/panel${which}-step`}
        center
        controls
        action={
          <button type="button" className="wpp__sheet" onClick={openSheet}>
            Technical details
            <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
              <path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
        }
      />
      {sheetEl}
    </>
  )
}
const NO_LABELS: LabelSpec[] = []

/**
 * The card's scene: the card's run (a step a unit, each played to 0.76 of it, the last to 0.9) read as the panel's own
 * story: the first step opens it, each part's step holds it opened with that part alone, the last closes it up.
 */
/** the parts too small to read whole in the card: picked, each is drawn close in a circle (Loupe) */
const SMALL_PARTS = ['pp-tie', 'pp-ferrule', 'pp-grp'] as const

export function PanelRun({ which, n, parts, t, bus, room, live }: { which: Which; n: number; parts: Part[]; t: Progress; bus: ReturnType<typeof createBus>; room: { current: Room }; live: { current: boolean } }) {
  const piece = useMemo<Progress>(() => ({ value: tAt(which, 0), listeners: new Set() }), [which])
  const focus = useRef<string | null>(null)
  useEffect(() => {
    const S = n + 2
    const on = () => {
      const v = t.value
      const k = Math.max(0, Math.min(S - 1, Math.floor(v + 1e-6)))
      const f = Math.min(1, Math.max(0, (v - k) / (k === S - 1 ? 0.9 : 0.76)))
      focus.current = k >= 1 && k <= n ? parts[k - 1].id : null
      piece.value = k === 0 ? tAt(which, f) : k <= n ? tAt(which, 1) : tAt(which, 1 + f)
      piece.listeners.forEach((g) => g())
    }
    on()
    t.listeners.add(on)
    return () => void t.listeners.delete(on)
  }, [t, piece, which, n, parts])
  return (
    <>
      <PieceStage t={piece} bus={bus} room={room} focus={focus} live={live} floor="light" />
      {/* (a small part picked: a ring on it, and a close look at it in a circle in the card's corner) */}
      <Loupe bus={bus} focus={focus} small={SMALL_PARTS} />
    </>
  )
}

function PanelsWide({ which }: { which: Which }) {
  const compact = false
  const section = useRef<HTMLElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const rx = useRef<HTMLSpanElement>(null)
  const ry = useRef<HTMLSpanElement>(null)
  const live = useLive(box)
  useCornerBox(section, box, rx, ry)
  const STILL = which === 30 ? STILL30 : STILL100
  const t = useMemo<Progress>(() => ({ value: compact ? STILL : tAt(which, 0), listeners: new Set() }), [compact, STILL, which])
  const bus = useMemo(createBus, [])
  /** the story's clock (0..2), for the panel's film where there is no 3D */
  const story = useMemo<Progress>(() => ({ value: 0, listeners: new Set() }), [])
  /** which of its parts is picked */
  const [part, setPart] = useState<number | null>(null)
  /** where its story is going: 0 whole, coming in; 1 opened; 2 closed up whole */
  const [goal, setGoal] = useState<0 | 1 | 2>(compact ? 1 : 0)
  const goalNow = useRef<0 | 1 | 2>(goal)
  /** opened and come to rest: its parts can be numbered; and the same, for the story's clock to read */
  const [still, setStill] = useState(compact)
  const stillNow = useRef(still)
  stillNow.current = still
  /** the part the model holds whole, read by it every frame */
  const focus = useRef<string | null>(null)
  /** the room the panel keeps to in its box: clear of the read-out at the top left, its rows of numbers, the hint at the foot */
  const room = useRef<Room>({ x: 0.04, y: 0.15, w: 0.92, h: 0.66 })

  const parts = which === 30 ? PARTS30 : PARTS100
  const panel = which === 30 ? SOLID : PAIRED
  const prefix = which === 30 ? 'a' : 'b'
  const labels = useMemo(() => LABELS.filter((l) => l.id.startsWith(prefix)), [prefix])
  focus.current = part === null ? null : parts[part].id

  // the story, on its own clock, its goal read off the page's scroll: coming in, opened; one scroll on, closed up
  useEffect(() => {
    const el = section.current
    if (!el || compact) return
    const reduced = prefersReducedMotion()
    const st = { s: 0, from: 0, to: 0, at: 0, dur: 0 }
    let raf = 0
    /** where the section stands on the page and how tall it is: read once, and again only when the page's size changes, never
     * every frame (a read after something else has written to the page makes the browser lay the whole page out there and then) */
    const at = { top: 0, height: 0, vh: 0 }
    const measure = () => {
      at.top = el.getBoundingClientRect().top + window.scrollY
      at.height = el.offsetHeight
      at.vh = window.innerHeight
    }
    measure()
    /** where the page was at the last look, so its way (down or up) is known; and whether the panel was at rest, opened */
    let lastY = window.scrollY - at.top
    let atRest = stillNow.current
    /** how long from one point of the story to another: its opening at the panel's pace, closing at its own */
    const span = (a: number, b: number) => {
      const lo = Math.min(a, b)
      const hi = Math.max(a, b)
      return Math.max(0, Math.min(hi, 1) - lo) * OPEN_S[which] + Math.max(0, hi - Math.max(lo, 1)) * CLOSE_S
    }
    const show = (s: number) => {
      const v = tAt(which, s)
      if (t.value !== v) {
        t.value = v
        t.listeners.forEach((f) => f())
      }
      if (story.value !== s) {
        story.value = s
        story.listeners.forEach((f) => f())
      }
      // (a render only when it changes: every render of the section draws its stage again)
      if (atRest !== (s === 1)) {
        atRest = s === 1
        setStill(atRest)
      }
    }
    const aimAt = (g: 0 | 1 | 2, now: number, snap: boolean) => {
      if (g !== goalNow.current) {
        goalNow.current = g
        setGoal(g)
      }
      if (snap || reduced) {
        st.s = st.from = st.to = g
        st.dur = 0
        return
      }
      if (st.to === g) return
      st.from = st.s
      st.to = g
      st.at = now
      st.dur = span(st.from, g)
    }
    const tick = (now: number) => {
      raf = 0
      const vh = at.vh
      const run = Math.max(1, at.height - vh)
      const y = window.scrollY - at.top
      const top = -y
      const bottom = at.height - y
      // which way the page is going: a step glides one way, so the goal turns once, the moment it sets off
      const down = y > lastY + 0.5
      const up = y < lastY - 0.5
      lastY = y
      const g = goalNow.current
      // out of sight below: whole, ready to open as it comes in; out of sight above: closed up, as it was left going on
      if (top >= vh - 1) aimAt(0, now, true)
      else if (bottom <= 1) aimAt(2, now, true)
      // come in (nearly at rest): it opens. At its stop, a scroll on closes it; back up from closed, it opens again
      else if (g === 0 && top < vh * 0.2) aimAt(1, now, false)
      else if (g === 1 && down && y > run * 0.06) aimAt(2, now, false)
      else if (g === 2 && up && y < run * 0.94 && y > -vh * 0.5) aimAt(1, now, false)
      // the story playing to its goal
      if (st.s !== st.to) {
        const u = st.dur > 0 ? (now - st.at) / (st.dur * 1000) : 1
        st.s = u >= 1 ? st.to : st.from + (st.to - st.from) * glide(u)
        if (st.s !== st.to) raf = requestAnimationFrame(tick)
      }
      // while it plays, the page does not leave the section (a scroll on, or back, waits for the panel to close or open)
      const busy = st.s !== st.to
      if (el.hasAttribute('data-busy') !== busy) el.toggleAttribute('data-busy', busy)
      show(st.s)
    }
    const on = () => {
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const resized = () => {
      measure()
      on()
    }
    on()
    // (the page's size changes when a section above grows or shrinks, or the window does)
    const sized = new ResizeObserver(resized)
    sized.observe(document.body)
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', resized)
    return () => {
      cancelAnimationFrame(raf)
      sized.disconnect()
      el.removeAttribute('data-busy')
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', resized)
    }
  }, [compact, t, which, story])

  // closed up (or not yet opened), no part is picked
  useEffect(() => {
    if (goal !== 1) setPart(null)
  }, [goal])
  // a part picked or let go: the stage is drawn again (at rest it draws nothing until asked), so the model fades to it and
  // its number comes up at once
  useEffect(() => {
    t.listeners.forEach((f) => f())
  }, [part, t])

  /** a part picked: seen alone, the rest faded back; picked again, all of them. From the panel closed up, the page goes
   * back up to it opened */
  const pick = (i: number) => {
    const el = section.current
    if (!compact && goalNow.current === 2 && el) {
      setPart(i)
      scrollToY(sectionY(el, 0))
      return
    }
    setPart((p) => (p === i ? null : i))
  }
  /** a number on the model picked */
  const pickNumber = (e: MouseEvent<HTMLElement>) => {
    const id = (e.target as Element | null)?.closest?.<HTMLElement>('.fc-pin')?.dataset.label
    if (!id || !id.startsWith(prefix)) return
    const i = Number(id.slice(prefix.length))
    if (Number.isInteger(i) && i >= 0 && i < parts.length) pick(i)
  }

  const [sheetEl, openSheet] = usePanelSheet(which)

  const closed = goal === 2
  // every number while none is picked; the one picked alone
  const shown = still ? (part === null ? parts.map((_, i) => `${prefix}${i}`) : [`${prefix}${part}`]) : []
  const titleId = `wp-panels-title-${which}`
  const wordsOn = part !== null ? part + 1 : closed ? parts.length + 1 : 0

  return (
    <>
      <section
        ref={section}
        id={which === 30 ? 'panels' : 'panels-sip'}
        className={`fu-layers wp-panels wp-panels--${which} on-yellow`}
        // the page's one scroll a step: opened at its top, closed up a screen on; going back up, the same two
        data-stops={compact ? undefined : '0,1'}
        data-no-top=""
        data-back="all"
        aria-labelledby={titleId}
        style={{ '--run': compact ? 1 : 2 } as CSSProperties}
      >
        <div className="fu-layers__pin">
          <div className="fu-layers__copy wp-panels__side">
            <div className="wp-panels__head">
              <h2 id={titleId} className="fu-layers__title">
                {which === 30 ? panel.name : '3-in-1'}
              </h2>
              <p className="wp-panels__thick num">{panel.thick} mm</p>
            </div>

            {/* the part picked, in words, as the answers' each answer: a headline and a line on it; before one is picked the
                panel's, closed up the panel whole. On a phone, its parts to pick from as a list */}
            {compact ? (
              <ol className="wp-parts" aria-label="The panel's parts">
                {parts.map((p, i) => (
                  <li key={p.id}>
                    <button type="button" className="wp-parts__row" aria-pressed={part === i} onClick={() => pick(i)}>
                      <span className="wp-parts__num num">{String(i + 1).padStart(2, '0')}</span>
                      <span className="wp-parts__name">{p.name}</span>
                      <span className="wp-parts__value">{p.value}</span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="wp-words" aria-live="polite">
                {[
                  { key: 'intro', kicker: `${parts.length} ${PARTS_ARE[which]}`, ...WORDS[which].intro },
                  ...parts.map((p, i) => ({ key: p.id, kicker: `${String(i + 1).padStart(2, '0')} / ${String(parts.length).padStart(2, '0')} · ${p.short} · ${p.value}`, head: p.head, about: p.about })),
                  { key: 'whole', kicker: `${panel.thick} mm`, ...WORDS[which].whole },
                ].map((w, k) => {
                  const on = k === wordsOn
                  return (
                    <div key={w.key} className="wp-word" data-on={on || undefined} aria-hidden={!on || undefined}>
                      <p className="wp-word__kicker num">{w.kicker}</p>
                      <h3 className="wp-word__head">{w.head}</h3>
                      <p className="wp-word__line">{w.about}</p>
                    </div>
                  )
                })}
              </div>
            )}

            {/* the way to its technical sheet: every figure is there */}
            <div className="wp-panels__foot">
              <button type="button" className="explore explore--line wp-panels__more" onClick={openSheet}>
                <span className="explore__label">View all technical details</span>
                <span className="explore__cell" aria-hidden="true">
                  <svg viewBox="0 0 20 20" width="20" height="20">
                    <path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                </span>
              </button>
            </div>
          </div>

          <figure className="fu-sheet" aria-label={`The ${which === 30 ? 'solid panel' : 'insulated curtain wall'}, opened, its ${PARTS_ARE[which]} numbered`}>
            <div ref={box} className="fu-box fu-sheet__box">
              <div className="fu-box__clip fu-sheet__view on-black" onClick={pickNumber}>
                <Stage3D shadows keyLight={false} sharp fallback={<TrackFilm name={`wp-panel${which}-wide`} t={story} from={0} to={2} frames={which === 30 ? 95 : 99} />}>
                  <PieceStage t={t} bus={bus} room={room} focus={focus} live={live} />
                  <LabelProjector bus={bus} bottom={58} top={20} rows={34} />
                </Stage3D>
                <Labels bus={bus} labels={labels} shown={shown} focus={part === null ? null : `${prefix}${part}`} />

                {/* which part is seen: its number of them, and its name */}
                <p className="fu-sheet__now" aria-live="polite">
                  <span className="num">{part === null ? `${panel.thick} mm` : `${String(part + 1).padStart(2, '0')} / ${String(parts.length).padStart(2, '0')}`}</span>
                  <span className="fu-sheet__name">{part === null ? `${which === 30 ? 'Solid wall panel' : panel.name}${closed ? ', whole' : ''}` : parts[part].short}</span>
                </p>

                {/* what can be done with it, once it has opened */}
                {still && <HintTag key={part === null ? 'pick' : 'all'} hint={(part === null ? PICK : ALL)[which]} className="fu-sheet__hint" />}
              </div>
              <i className="fu-box__dot" aria-hidden="true">
                <span ref={rx} className="fu-box__x num" />
                <span ref={ry} className="fu-box__y num" />
              </i>
            </div>
          </figure>

          {/* the panel's parts on a bar to pick from: each picked shown alone, picked again let go */}
          {!compact && <StepBar label={which === 30 ? 'The solid panel’s parts' : 'The insulated curtain wall’s layers'} names={parts.map((p) => p.short)} step={part ?? -1} onGo={pick} skip={false} pick />}
        </div>
      </section>

      {sheetEl}
    </>
  )
}
