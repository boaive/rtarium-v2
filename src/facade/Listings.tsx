import { useEffect, useMemo, useRef, type CSSProperties, type ComponentType, type ReactNode } from 'react'
import { damp, prefersReducedMotion } from '../lib/motion'
import { scrollToY } from '../lib/scroll'
import { LabelProjector, Labels, Stage3D, type LabelSpec } from './three/Stage3D'
import { createBus, type LabelBus } from './three/kit'
import { listingStops, smooth, type Progress } from './progress'
import { useLive } from './unitized/live'
import { Skip } from './unitized/StepBar'

/**
 * A few points told as listings, in the rainscreen barrier's grammar and its styles (`rainscreen.css`, `fr-bw`), on a wide
 * screen: the Stud Frame components' ("Built to breathe with the heat"), and what the Insulated Curtain Walls do for the
 * building, which the owner asked for the same (23 Dec 2026). On yellow, each listing's black 3D box opens out of the right edge as it comes
 * up, the words standing on the yellow beside it; the listing holds for a long, slow stretch of scroll while its 3D makes
 * one move, then its box folds back into the corner as the next one's opens. Each is drawn into a row under the header as
 * it is passed (never struck, a way back); the last as its own listing arrives, so its slot is never left empty. The rows
 * leave with the section. (A phone's: ListingScreen.)
 */

export interface Listing {
  id: string
  row: [string, string]
  head: ReactNode
  Scene: ComponentType<{ t: Progress; bus: LabelBus; live: { current: boolean }; compact: boolean }>
  /** its canvas let go once it is far behind (Stage3D: a page with many) */
  release?: boolean
  /** words on its 3D; the scene says when each is shown (`bus.shown`) */
  labels?: LabelSpec[]
}
/** what stands in for a listing's 3D where there is none, given how far its move has been scrolled */
type Fallback = (k: number, t: Progress) => ReactNode
const NONE: string[] = []

/** how many rows a listing's stage stands under: the last leaves its own row's slot empty, so its row is lowered into free space, over nothing */
const under = (k: number, n: number) => (k === n - 1 ? n : k)

/** the barrier's timings: screens of scroll per listing, the stretch of its hold in which its 3D plays, the last's row drawn in while it still holds */
const RUN = 3.1
const PLAY: [number, number] = [0.05, 1.75]
const RUN_LAST = 3.25
const runOf = (k: number, n: number) => (k === n - 1 ? RUN_LAST : RUN)
const OPENED = 0.3
const CLOSING = -0.1
const CLOSED = -0.65
const FIRST: [number, number] = [0.67, 0.06]

type Rect = [number, number, number, number]
const LAYOUT: { words: Rect; view: Rect; fold: Rect } = {
  words: [0, 0, 0.4, 1],
  view: [0.4, 0, 0.6, 1],
  fold: [1, 0, 0, 1],
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const mix = (a: Rect, b: Rect, t: number): Rect => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]

interface Refs {
  block: (HTMLElement | null)[]
  stage: (HTMLDivElement | null)[]
  view: (HTMLDivElement | null)[]
  viewIn: (HTMLDivElement | null)[]
  rx: (HTMLSpanElement | null)[]
  ry: (HTMLSpanElement | null)[]
  t: Progress[]
}

function ListingView({ item, k, n, id, title, refs, fallback }: { item: Listing; k: number; n: number; id: string; title: string; refs: Refs; fallback?: Fallback }) {
  const bus = useMemo(createBus, [])
  const view = useRef<HTMLDivElement | null>(null)
  const live = useLive(view)
  const { Scene } = item
  return (
    <article ref={(el) => void (refs.block[k] = el)} className="fr-bw__block" style={{ '--k': under(k, n), '--run': runOf(k, n) } as CSSProperties} aria-labelledby={`${id}-${item.id}`}>
      <div ref={(el) => void (refs.stage[k] = el)} className="fr-bw__stage">
        <div className="fr-bw__words" style={{ '--x': LAYOUT.words[0], '--y': LAYOUT.words[1], '--w': LAYOUT.words[2], '--h': LAYOUT.words[3] } as CSSProperties}>
          <div className="fr-bw__top">
            {/* said once, on the first listing */}
            {k === 0 ? (
              <h2 id={`${id}-title`} className="fr-kicker">
                {title}
              </h2>
            ) : (
              <span aria-hidden="true" />
            )}
            <p className="fr-count num" aria-hidden="true">
              0{k + 1} <span>/ 0{n}</span>
            </p>
          </div>
          <div id={`${id}-${item.id}`} className="fr-bw__beat">
            {item.head}
          </div>
        </div>

        <div
          ref={(el) => {
            refs.view[k] = el
            view.current = el
          }}
          className="fr-bw__box fr-bw__box--view"
          style={{ visibility: 'hidden' }}
        >
          <div ref={(el) => void (refs.viewIn[k] = el)} className="fr-bw__in">
            <div className="fr-bw__win">
              <Stage3D shadows keyLight={false} release={item.release} fallback={fallback?.(k, refs.t[k])}>
                <Scene t={refs.t[k]} bus={bus} live={live} compact={false} />
                {item.labels && <LabelProjector bus={bus} bottom={16} />}
              </Stage3D>
              {item.labels && <Labels bus={bus} labels={item.labels} shown={NONE} />}
            </div>
          </div>
          <i className="fr-bw__dot" aria-hidden="true">
            <span ref={(el) => void (refs.rx[k] = el)} className="fr-bw__x num" />
            <span ref={(el) => void (refs.ry[k] = el)} className="fr-bw__y num" />
          </i>
        </div>
      </div>
    </article>
  )
}

export function Listings({ id, title, label, listings, fallback }: { id: string; title: string; label: string; listings: Listing[]; fallback?: Fallback }) {
  const n = listings.length
  const section = useRef<HTMLElement>(null)
  const rowsLayer = useRef<HTMLElement>(null)
  const rows = useRef<(HTMLButtonElement | null)[]>([])
  const refs = useMemo<Refs>(() => ({ block: [], stage: [], view: [], viewIn: [], rx: [], ry: [], t: listings.map(() => ({ value: 0, listeners: new Set() })) }), [listings])

  useEffect(() => {
    const reduced = prefersReducedMotion()
    let raf = 0
    let last = performance.now()
    const eased = listings.map(() => -1)
    /** well off the screen and nothing left to finish: a scroll elsewhere on the page costs it one reading, no more */
    let resting = false
    const tick = (time: number) => {
      raf = 0
      const far = section.current?.getBoundingClientRect()
      const away = !!far && (far.bottom < -window.innerHeight || far.top > 2 * window.innerHeight)
      if (away && resting) return
      const dt = Math.min(0.1, Math.max(0, (time - last) / 1000))
      last = time
      const vh = window.innerHeight
      // (every size and place read first, then every style written: one layout a frame. Read listing by listing between
      // the writes, the page was laid out again three or four times a frame, which a phone felt as a lag)
      const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0
      const rowH = rows.current[0]?.offsetHeight ?? 0
      const rects = listings.map((_, k) => [refs.block[k]?.getBoundingClientRect() ?? null, refs.stage[k]?.getBoundingClientRect() ?? null] as const)
      const sec = section.current?.getBoundingClientRect()
      let moving = false
      listings.forEach((_, k) => {
        const [r, sr] = rects[k]
        if (!r || !sr) return
        const rest = navH + under(k, n) * rowH
        // where the listing is: 1 its stage at the foot of the screen, 0 held, −1 gone above
        const p = (sr.top - rest) / Math.max(1, sr.height)
        // its boxes: out of the corner as it comes up, back into it as it goes (the overview's timings)
        const [a, z] = k === 0 ? FIRST : [1, OPENED]
        const g = reduced ? 1 : p >= 0 ? 1 - ease(clamp01((p - z) / (a - z))) : 1 - ease(clamp01((p - CLOSING) / (CLOSED - CLOSING)))
        // the 3D's own run, while it is held, eased so a wheel's steps arrive as one glide
        const s = Math.max(0, (rest - r.top) / vh)
        const target = smooth(PLAY[0], PLAY[1], s)
        eased[k] = eased[k] < 0 || reduced ? target : damp(eased[k], target, 8, dt)
        if (Math.abs(eased[k] - target) < 1e-4) eased[k] = target
        else moving = true
        const tk = refs.t[k]
        if (tk.value !== eased[k]) {
          tk.value = eased[k]
          tk.listeners.forEach((f) => f())
        }
        const SW = sr.width
        const SH = sr.height
        // what the box holds, at the size it stands open at: set on every listing, on the screen or not, so each scene has a
        // size, and is built, behind the loading screen (a canvas of no size is not built until it has one: mid-scroll)
        const inner = refs.viewIn[k]
        if (inner) {
          const iw = `${(LAYOUT.view[2] * SW).toFixed(1)}px`
          const ih = `${(LAYOUT.view[3] * SH).toFixed(1)}px`
          if (inner.style.width !== iw) inner.style.width = iw
          if (inner.style.height !== ih) inner.style.height = ih
        }
        if (sr.bottom > 0 && sr.top < vh) {
          // each box between folded and open; what it holds stays where it stands open, its edges reveal it
          const box = (cell: HTMLDivElement | null, inner: HTMLDivElement | null, open: Rect, fold: Rect) => {
            if (!cell || !inner) return [0, 0]
            const [x, y, w, h] = mix(fold, open, g)
            cell.style.transform = `translate3d(${(x * SW).toFixed(1)}px, ${(y * SH).toFixed(1)}px, 0)`
            cell.style.width = `${(w * SW).toFixed(1)}px`
            cell.style.height = `${(h * SH).toFixed(1)}px`
            cell.style.visibility = w * h > 1e-5 ? 'visible' : 'hidden'
            inner.style.transform = `translate3d(${((open[0] - x) * SW).toFixed(1)}px, ${((open[1] - y) * SH).toFixed(1)}px, 0)`
            return [w * SW, h * SH]
          }
          const [vw, vhh] = box(refs.view[k], refs.viewIn[k], LAYOUT.view, LAYOUT.fold)
          const rx = refs.rx[k]
          const ry = refs.ry[k]
          if (rx) rx.textContent = `X: ${Math.round(vw)}`
          if (ry) ry.textContent = `Y: ${Math.round(vhh)}`
        }
        // its outcome is drawn into its row as it goes, the listing's words passing up behind the rows;
        // the last as its own listing arrives, so its slot is never left empty
        const row = rows.current[k]
        if (row) {
          const lastOne = k === n - 1
          const d = reduced ? Number(lastOne ? p < 0.15 : p < -0.1) : ease(lastOne ? smooth(0.6, 0.15, p) : smooth(-0.02, -0.3, p))
          row.style.transform = `translate3d(0, ${((d - 1) * 100).toFixed(3)}%, 0)`
          row.style.visibility = d > 0.002 ? 'visible' : 'hidden'
          row.tabIndex = d > 0.5 ? 0 : -1
          row.toggleAttribute('data-docked', d > 0.5)
        }
      })
      // the rows leave with the section, never riding on into the next one
      if (sec && rowsLayer.current) rowsLayer.current.style.transform = `translate3d(0, ${Math.min(0, sec.bottom - vh).toFixed(1)}px, 0)`
      resting = away && !moving
      if (moving) raf = requestAnimationFrame(tick)
    }
    const kick = () => {
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }
    // (a new size: every box measured again, on the screen or not)
    const sized = () => {
      resting = false
      kick()
    }
    kick()
    window.addEventListener('scroll', kick, { passive: true })
    window.addEventListener('resize', sized)
    return () => {
      window.removeEventListener('scroll', kick)
      window.removeEventListener('resize', sized)
      cancelAnimationFrame(raf)
    }
  }, [refs, listings, n])

  // one scroll a step, by the page's stepper: each listing as it arrives, then its 3D played out, a scroll of its own
  useEffect(() => {
    const el = section.current
    if (!el) return
    const write = () => {
      const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0
      const rowH = rows.current[0]?.offsetHeight ?? 0
      listingStops(el, refs.block, (k) => navH + under(k, n) * rowH, PLAY[1])
    }
    // going up, back through it the same way, a listing at a time (as the Rainscreen barrier), never over it whole
    el.dataset.back = 'all'
    write()
    window.addEventListener('resize', write)
    return () => window.removeEventListener('resize', write)
  }, [refs, listings, n])

  /** a row takes you back to where its listing's 3D has played out */
  const go = (k: number) => {
    const b = refs.block[k]
    if (!b) return
    const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0
    const rowH = rows.current[0]?.offsetHeight ?? 0
    scrollToY(b.getBoundingClientRect().top + window.scrollY - (navH + under(k, n) * rowH) + PLAY[1] * window.innerHeight)
  }

  return (
    <section ref={section} id={id} className="fr-bw" aria-labelledby={`${id}-title`} style={{ '--run': RUN } as CSSProperties}>
      <nav ref={rowsLayer} className="fr-bw__rows" aria-label={label}>
        <ol>
          {listings.map((it, k) => (
            <li key={it.id} className="fr-bw__slot" style={{ '--k': k } as CSSProperties}>
              <button ref={(el) => void (rows.current[k] = el)} type="button" className="fr-row" tabIndex={-1} onClick={() => go(k)} aria-label={`${it.row[0]}: ${it.row[1]}. Back to it`}>
                <span className="fr-row__num num">0{k + 1}</span>
                <span className="fr-row__name">{it.row[0]}</span>
                <span className="fr-row__tag">
                  <i aria-hidden="true" />
                  {it.row[1]}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <Skip label={label} className="fr-skip" />
      </nav>
      <div className="fr-bw__cap" aria-hidden="true" />
      {listings.map((it, k) => (
        <ListingView key={it.id} item={it} k={k} n={n} id={id} title={title} refs={refs} fallback={fallback} />
      ))}
    </section>
  )
}
