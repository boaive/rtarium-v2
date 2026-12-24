import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { StageLabel, useOrbitDrag, useStageRegion } from '../three/Stage'
import { setShared, stage, useStageValue } from '../three/stageStore'
import { PHONE_TRAVEL, tourWash } from '../three/poses'
import { Lines } from '../components/Chapter'
import { Link } from '../lib/router'
import { damp, nativeScroll, prefersReducedMotion, useIsCompact } from '../lib/motion'
import { scrollToY, setAsideSmoothScroll } from '../lib/scroll'
import { builds, opening } from '../lib/builds'

declare global {
  interface Window {
    /** development: the tour's film recorder sets the tour here (screens), exactly, and the stage holds its opening turn */
    __tourAt?: number
    /** development: the card films' recorder sets a phone card's clock here (s since it was reached), StageScene */
    __cardAt?: number
  }
}

/** the screens of the opening tour: the piece, the mesh built out, the cavity, the light */
const SCREENS = 4
/**
 * On a phone the tour names nothing in the cavity: after its line ("An open core", over the mesh seen from just above)
 * one swipe sends the camera down between the faces and on along the cavity, through the mesh, into the white, and
 * About comes out of it. Its screens: the opening, the mesh built out, the line, the flight, the white. Each is a place
 * on the tour (`at`, as on a wide screen: 1 built, 2 between the faces, 2.5 all white): the camera is down between the
 * faces half way into the flight's screen, holds there (in the yellow) while it flies on, and the white comes in over
 * the last of it. A phone's tour ends in the white: it does not come back out onto the mesh.
 */
const PHONE_KEYS: [number, number][] = [
  [0, 0],
  [1, 1],
  [2, 1.72],
  [2.5, 2],
  [3.3, 2.03],
  // (all white by where the white hands over to About: HANDOFF.at)
  [3.85, 2.5],
  [5, 2.5],
]
const PHONE_SCREENS = 5
/** the screens a phone's swipe stops on in the tour (then About's top): the opening, the mesh built out, the line */
const PHONE_STOPS = [0, 1, 2]
/** on a phone, where the flight along the cavity sets off and where it has gone its whole way (screens) */
const FLIGHT: [number, number] = [2.5, 4]
function phoneTour(s: number) {
  for (let k = 1; k < PHONE_KEYS.length; k++) {
    const [s1, p1] = PHONE_KEYS[k]
    const [s0, p0] = PHONE_KEYS[k - 1]
    if (s <= s1) return p0 + ((s - s0) / (s1 - s0)) * (p1 - p0)
  }
  return PHONE_KEYS[PHONE_KEYS.length - 1][1]
}
/** the height of one of a phone's tour screens (all alike, the section their stack) */
const screenH = (el: HTMLElement) => el.offsetHeight / PHONE_SCREENS
/** on a phone, how far on along the cavity the camera has flown (m): evenly with the page, from the flight's start to its end */
const phoneDive = (s: number) => PHONE_TRAVEL * Math.min(1, Math.max(0, (s - FLIGHT[0]) / (FLIGHT[1] - FLIGHT[0])))

/**
 * The opening tour, the one vertical sequence on the page tied to the scroll. Four screens: the
 * headline beside a piece of mesh lying on the yellow ground; the mesh built out to the edges of
 * the screen while the headline dissolves into it; the camera between the two faces, on into white
 * light; out of the white, close on the mesh; and, as About comes up, drawing back from it as About's
 * first view, so the two meet without a cut. The scroll position
 * is damped into `stage.tour` (0..4) every frame and written to `--p` for the copy; how far the
 * tour has gone into the light is written to `--wash` for the ground.
 */
function useTour(section: RefObject<HTMLElement | null>, onScreen: (i: number) => void, phone: boolean) {
  const screenCb = useRef(onScreen)
  screenCb.current = onScreen
  useEffect(() => {
    const el = section.current
    if (!el) return
    const root = document.documentElement
    // a phone: --wash goes only on the two things that read it (the ground's wash, the tour's words), never on the
    // page's root, where each change would make the browser restyle the whole page, every frame of the tour
    const washOn = phone ? ([document.querySelector<HTMLElement>('.ground'), el].filter(Boolean) as HTMLElement[]) : [root]
    let washText = ''
    let pText = ''
    let raf = 0
    let last = performance.now()
    let p = -1
    let dive = -1
    let shown = -1
    const tick = (now: number) => {
      raf = 0
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const r = el.getBoundingClientRect()
      const vh = window.innerHeight
      // one screen more than it has: leaving the light, the tour carries on into About's first view
      const screens = phone ? PHONE_SCREENS : SCREENS
      // (a phone's tour is measured by its own screens, as tall as the screen with its address bar showing: measured by
      // the window, which grows as the bar slides away, the page at rest on a screen would read as part way to it)
      // (in development the tour's film recorder sets where it is, exactly: scripts/tour-film.mjs)
      const forced = import.meta.env.DEV ? window.__tourAt : undefined
      const at = forced ?? Math.min(screens, Math.max(0, -r.top / (phone ? screenH(el) : vh)))
      const target = phone ? phoneTour(at) : at
      // (a phone scrolls natively, the finger's own pace: the tour eases after it at veedo.space's rate, 9.5 a second, so a
      // fling's uneven steps never show in the picture)
      p = p < 0 || forced !== undefined || prefersReducedMotion() ? target : damp(p, target, phone ? 9.5 : 10, dt)
      if (Math.abs(p - target) < 1e-4) p = target
      const deep = phone ? phoneDive(at) : 0
      dive = dive < 0 || forced !== undefined || prefersReducedMotion() ? deep : damp(dive, deep, phone ? 9.5 : 10, dt)
      if (Math.abs(dive - deep) < 1e-4) dive = deep
      stage.tour = p
      stage.tourDive = dive
      stage.wash = tourWash(p)
      // (written only when they change: an unchanged write still costs the browser a restyle)
      const pNext = p.toFixed(phone ? 3 : 4)
      if (pNext !== pText) el.style.setProperty('--p', (pText = pNext))
      // (a phone's tour ends in the white and About rises out of it on the same warm white: the wash holds whole until the
      // tour's last screen has left, then goes, so the screens after it keep their own grounds)
      const washNext = (phone && r.bottom <= 1 ? 0 : stage.wash).toFixed(phone ? 3 : 4)
      if (washNext !== washText) for (const w of washOn) w.style.setProperty('--wash', (washText = washNext))
      // the header and the labels follow the ground: yellow, then the white of the light
      if (r.top <= vh * 0.5 && r.bottom > vh * 0.5) setShared({ chapter: 'hero', step: 0, ground: stage.wash > 0.5 ? 'light' : 'yellow' })
      const i = Math.min(screens - 1, Math.max(0, Math.round(at)))
      if (i !== shown) {
        shown = i
        screenCb.current(i)
      }
      if (p !== target || dive !== deep) raf = requestAnimationFrame(tick)
    }
    const kick = () => {
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }
    kick()
    window.addEventListener('scroll', kick, { passive: true })
    window.addEventListener('resize', kick)
    return () => {
      window.removeEventListener('scroll', kick)
      window.removeEventListener('resize', kick)
      cancelAnimationFrame(raf)
      for (const w of washOn) w.style.removeProperty('--wash')
    }
  }, [section, phone])
}

/** the points named in the cavity (a wide screen's: a phone names nothing there) */
const POINTS = [
  { anchor: 'tour-face-a', name: 'Upper basalt face' },
  { anchor: 'tour-fibres', name: 'Connecting fibres' },
  { anchor: 'tour-face-b', name: 'Lower basalt face' },
]

/**
 * A phone's hand-over from the white to About: how far into its white screen it starts (screens); how long the page is
 * held on About under the curtain at least, how long a fling must have been quiet before it is let go, and the most it
 * is held (ms); how long About takes to come out of the white (ms); and the same hold and quiet in frames too, so a
 * slow frame never ends the hold early
 */
// (it starts as the glide is all but into the white, 91% of it, the curtain the same white: sooner, all but unseen)
const HANDOFF = { at: PHONE_SCREENS - 1 - 0.15, hold: 25, quiet: 25, most: 2400, fade: 220, frames: 2, quietFrames: 1 }

/**
 * A phone's tour ends in the white, and About does not scroll up into it: once the page goes on down into the white past
 * its top (the flight through the cavity: useSwipePager; however fast), a warm-white curtain holds the screen and the page is set on About's first view. A fling still
 * running is held there under the curtain (put back each frame it pushes the page on) until it has died out, so even a
 * hard flick lands on About's first view, never past it; then the curtain clears and About comes out of the white.
 * From there the page scrolls as any page does; going back up, it scrolls back through the white into the cavity.
 */
/** the way back from About into the tour, the hand-off's own (useWhiteHandoff), for the swipe pager to take */
type Back = { current: ((to: number) => void) | null }

function useWhiteHandoff(section: RefObject<HTMLElement | null>, curtain: RefObject<HTMLDivElement | null>, phone: boolean, back: Back) {
  useEffect(() => {
    const el = section.current
    const veil = curtain.current
    if (!phone || !el || !veil) return
    let lastY = window.scrollY
    let lastAt = -el.getBoundingClientRect().top / screenH(el)
    /** handed over, until the page is back above the white */
    let done = false
    let clear = 0
    let pin = 0
    /** where the page is held while the curtain is up, and when a fling last pushed it off */
    const held = { target: 0, moved: 0 }
    /** a fling (or a finger) still pushing the page on: put back on About's first view, out of sight under the curtain */
    const putBack = () => {
      if (Math.abs(window.scrollY - held.target) <= 1) return
      window.scrollTo({ top: held.target, behavior: 'instant' as ScrollBehavior })
      held.moved = performance.now()
    }
    const land = (target: number) => {
      const start = performance.now()
      held.target = target
      held.moved = start
      let frames = 0
      let quiet = 0
      /** the push the last frame knew of */
      let seen = start
      const hold = () => {
        const now = performance.now()
        putBack()
        lastY = window.scrollY
        frames++
        // (a frame after a push, put back here or by a scroll event since the last frame, is not a quiet one)
        if (held.moved !== seen) {
          seen = held.moved
          quiet = 0
        } else quiet++
        const settled = now - start >= HANDOFF.hold && now - held.moved >= HANDOFF.quiet && frames >= HANDOFF.frames && quiet >= HANDOFF.quietFrames
        if (!settled && now - start < HANDOFF.most) {
          pin = requestAnimationFrame(hold)
          return
        }
        pin = 0
        // still now: the curtain clears, and About comes out of the white
        veil.classList.add('is-clearing')
        veil.classList.remove('is-on')
        window.clearTimeout(clear)
        clear = window.setTimeout(() => veil.classList.remove('is-clearing'), prefersReducedMotion() ? 0 : HANDOFF.fade)
      }
      pin = requestAnimationFrame(hold)
    }
    const onScroll = () => {
      // (held under the curtain: every push of a fling is put back at once)
      if (pin) return putBack()
      const y = window.scrollY
      const down = y > lastY
      lastY = y
      const at = -el.getBoundingClientRect().top / screenH(el)
      const from = lastAt
      lastAt = at
      // (back up on the white, or above it: the next swipe down from it hands over again)
      if (at <= PHONE_SCREENS - 0.5) done = false
      // crossing into the white going down, from the tour's last part (a hard flick may cross it, and even About's top,
      // in one go); a jump from elsewhere (a link in the menu, the page opened on a chapter) is never caught
      if (done || !down || from >= HANDOFF.at || at < HANDOFF.at) return
      if (from < HANDOFF.at - 3 || at > PHONE_SCREENS + 2) return
      done = true
      stage.heldAt = performance.now()
      // the curtain, at once: the screen is already the white it is
      veil.classList.remove('is-clearing')
      veil.classList.add('is-on')
      const target = el.offsetTop + el.offsetHeight
      window.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior })
      lastY = window.scrollY
      lastAt = PHONE_SCREENS
      land(target)
    }
    /*
     * Back up from About, the way down in reverse: About fades to the white, the page is set in the white (the tour's
     * last screen, all white by then), the curtain lifts unseen, and the page glides out of the white to `to`
     */
    let away = 0
    back.current = (to: number) => {
      stage.heldAt = performance.now()
      veil.classList.add('is-clearing')
      requestAnimationFrame(() => veil.classList.add('is-on'))
      window.clearTimeout(away)
      away = window.setTimeout(() => {
        window.scrollTo({ top: el.offsetTop + (PHONE_SCREENS - 1) * screenH(el), behavior: 'instant' as ScrollBehavior })
        lastY = window.scrollY
        lastAt = PHONE_SCREENS - 1
        done = false
        // (two frames for the white to take the ground and the 3D under it, then the curtain goes and the glide sets off)
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            veil.classList.remove('is-clearing', 'is-on')
            window.scrollTo({ top: to, behavior: 'smooth' })
          }),
        )
      }, prefersReducedMotion() ? 0 : HANDOFF.fade)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.clearTimeout(clear)
      window.clearTimeout(away)
      cancelAnimationFrame(pin)
      back.current = null
    }
  }, [section, curtain, phone, back])
}

/**
 * A phone's swipe: how far the finger must go (share of the screen), or how fast (px/ms), to move on a stop; and how
 * long the page must have been still before a page left between two stops is brought to the nearer (ms)
 */
const SWIPE = { reach: 0.06, flick: 0.45, settle: 140 }
/**
 * a tablet (a touch screen 600 px or more on its short side): a swipe counts with half the reach and a slower flick. Its
 * screen is taller and its CSS pixels larger, so the phone's share of the screen asked for a much longer swipe there
 * (the user's, 18 Nov 2026: several swipes on one screen of the tour); a phone is left as it is
 */
const SWIPE_TABLET = { reach: 0.03, flick: 0.28 }
const swipeOf = () => (typeof screen !== 'undefined' && Math.min(screen.width, screen.height) >= 600 ? SWIPE_TABLET : SWIPE)
/** a glide's length (ms): a screen's, more for each screen past the first, and the most */
const GLIDE_MS = { screen: 640, more: 240, most: 1100 }
/**
 * the flight through the cavity, from the line into the white (ms): an even pace, neither slow nor fast, that sets off
 * the moment the finger lets go and eases a little at either end (About takes over in the white, ~88% of the way)
 */
const FLIGHT_MS = 2500
const flightEase = (t: number) => 0.5 * t + 0.25 * (1 - Math.cos(Math.PI * t))
/** a glide's ease: away at once, settling softly, and reaching its stop exactly (a bare 1 - 2^-10t stops 0.1% short and
 * jumped the rest on its last frame, a pixel or two once the page had all but come to rest: a twitch at every landing) */
const glideEase = (t: number) => (1 - Math.pow(2, -10 * t)) / (1 - Math.pow(2, -10))

/**
 * A stretch of a phone's Home that goes a stop a swipe: its stops, top to bottom (px), and where a swipe on out of its
 * last stop goes (null: nowhere of its own, the page scrolls on freely)
 */
interface Zone {
  stops: number[]
  after: number | null
  /** the tour's: its last stop is About's top, reached from the tour, never a stop a swipe from it sets off from going down */
  tour?: boolean
}

/**
 * The stretches of a phone's Home that go a stop a swipe: the tour, its screens to the cavity's line and on (one swipe,
 * the flight through the cavity and the white) to About's top; and a section that names its own stops (`data-swipe-stops`,
 * shares of its run: What it replaces, a card a swipe), and one more on to the section after it. Everywhere else the page
 * scrolls freely.
 */
function pagedZones(tour: HTMLElement): Zone[] {
  const vh = window.innerHeight
  const sh = screenH(tour)
  const aboutTop = Math.round(tour.offsetTop + tour.offsetHeight)
  // (the flight and the white are no stops: from the line one swipe flies through them to About)
  const zones: Zone[] = [{ stops: [...PHONE_STOPS.map((k) => Math.round(tour.offsetTop + k * sh)), aboutTop], after: null, tour: true }]
  // (a phone that scrolls natively, motion.ts `nativeScroll`: only the tour goes a stop a swipe, its flight to About
  // playing by itself; from About on, the browser's own scroll alone)
  if (nativeScroll()) return zones
  for (const p of document.querySelectorAll<HTMLElement>('[data-swipe-stops], [data-swipe-rows]')) {
    const top = p.getBoundingClientRect().top + window.scrollY
    // a chapter of screen-tall parts: a stop at each part's top, and on out of the last to the section after it
    if (p.hasAttribute('data-swipe-rows')) {
      const rows = [...p.querySelectorAll<HTMLElement>('.eb-row')].map((r) => Math.round(r.getBoundingClientRect().top + window.scrollY))
      if (rows.length) zones.push({ stops: rows, after: Math.round(top + p.offsetHeight) })
      continue
    }

    // (its run: what its pinned panel, `data-swipe-pin`, stands still through)
    const pin = p.querySelector<HTMLElement>('[data-swipe-pin]')
    const run = Math.max(1, p.offsetHeight - (pin?.offsetHeight ?? vh))
    const stops = (p.dataset.swipeStops ?? '')
      .split(',')
      .map(Number)
      .filter(Number.isFinite)
      .map((f) => Math.round(top + f * run))
    if (stops.length) zones.push({ stops, after: Math.round(top + p.offsetHeight) })
  }
  return zones
}

/**
 * how far under About's top a page still counts as standing on it, going back up (px): scrolled back to the top by hand it
 * rests a little under it, and a swipe up from there ran on into the white, then was brought back down to About's top
 */
const AT_ABOUT = 60

/** the zone the page stands in at `y` going `dir` (0: either way), if any */
function zoneAt(zones: Zone[], y: number, dir: number) {
  return zones.find((z) => {
    const first = z.stops[0]
    const last = z.stops[z.stops.length - 1]
    // (the tour's last stop, About's top, belongs to it only going back up: down from there the page is free)
    if (z.tour && y > last - 3 && y < last + AT_ABOUT) return dir < 0
    return y > first - 3 && y < last + 3
  })
}

const nearestOf = (stops: number[], y: number) => stops.reduce((a, s) => (Math.abs(s - y) < Math.abs(a - y) ? s : a), stops[0])

/**
 * A phone's Home goes a stop a swipe where a stop a swipe tells the story (pagedZones): the tour, a screen a swipe and
 * then one swipe that flies through the cavity and the white to About (a flight of its own pace, the finger's swipe only
 * setting it off); and the deck of What it replaces, a card a swipe and one on to Innovation. There,
 * while the finger is down the page is the browser's own and follows it exactly; once it lets go, the page goes on to
 * the next stop that way (never past it, however hard the flick), or back to the one it set off from if the swipe was a
 * small one, in the browser's own smooth scroll (run off the page's thread, so it keeps its pace while the 3D draws).
 * Everywhere else the page scrolls freely, with the finger and its fling; and a page that comes to rest inside a paged
 * stretch between two stops (a fling run on into it) is brought to the nearer. A touch that took a mesh in hand, or that
 * the white handed over to About, is left alone; back up from About's top the way is the white's (useWhiteHandoff).
 */
function useSwipePager(section: RefObject<HTMLElement | null>, phone: boolean, back: Back) {
  useEffect(() => {
    const el = section.current
    if (!phone || !el || prefersReducedMotion()) return
    // (the smooth scroll set aside: written a frame behind the page, it would pull at the page's own glides)
    const bringBack = setAsideSmoothScroll()
    const touch = { y: 0, x: 0, t: 0, at: 0, from: 0, down: false, multi: false }
    /*
     * A swipe in a paged stretch is the page's own from its first move: the page follows the finger exactly (its moves
     * cancelled, the scroll set here), so the browser never starts a fling of its own. Left to the browser, the finger's
     * fling ran on, off the page's thread, under the glide to the next stop: the two pulled the page back and forth a
     * few pixels a frame for a third of a second as it landed, a shake at the start of every section (and the browser's
     * bars slid in and out with it, resizing the screen mid-glide). `drag`: the swipe taken (where the page and the
     * finger were as it was), or null: the browser's (a sideways move, or a swipe on out of a stretch to where the page
     * goes freely, which keeps its fling); `decided`: settled on the touch's first move, the only one that can be
     * cancelled.
     */
    let drag: { base: number; y0: number } | null = null
    let decided = false
    /*
     * The browser's bar (Chrome's address bar, Safari's toolbar) slides away only under the browser's own scroll by a
     * finger, never under a page moved by a script: with every swipe in the tour taken, it never went. So while it still
     * shows, a swipe down the tour is left to the browser (`native`), which scrolls with the finger and slides the bar
     * away; once that swipe's fling has run out, the page is brought to the nearer stop (`settle`), the one after the
     * other, never both at once (rule 1). The bar gone, the swipes are taken again; a taken swipe never brings it back.
     * Whether it shows: the window shorter than the screen gets with the bar slid away (a probe 100lvh tall).
     */
    let native = false
    const probe = document.createElement('div')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText = 'position:fixed;top:0;left:-10px;width:1px;height:100lvh;visibility:hidden;pointer-events:none'
    document.body.appendChild(probe)
    const barShowing = () => probe.offsetHeight - window.innerHeight > 24
    /** where the last glide was going, and until when it runs (ms) */
    let aim: number | null = null
    let aimUntil = 0
    /** the flight through the cavity under way: the page is the flight's until the white hands it to About */
    let flying = false
    /*
     * The glide to a stop: away at once and settling softly (an expo ease-out, as a smooth-scroll's), stepped frame by
     * frame with the 3D, so the mesh and the page move as one. (The browser's own smooth scroll set off slowly and ran on
     * a track of its own: on a phone, drawing the 3D at fewer frames than the page scrolled, the mesh trailed the page.)
     * A finger on the screen stops it where it is; the white handing over to About takes it from there.
     * The flight through the cavity (`flight`) goes at its own even pace instead, and a finger does not stop it: it is
     * one short move from the line to About, which the white hands over to as it comes in.
     */
    let anim = 0
    const glide = (to: number, flight = false) => {
      cancelAnimationFrame(anim)
      flying = false
      const from = window.scrollY
      const far = to - from
      aim = to
      if (Math.abs(far) < 1) return
      const ms = flight ? FLIGHT_MS : Math.min(GLIDE_MS.most, GLIDE_MS.screen + Math.max(0, Math.abs(far) / window.innerHeight - 1) * GLIDE_MS.more)
      const t0 = performance.now()
      aimUntil = t0 + ms + 100
      flying = flight
      const frame = (now: number) => {
        if ((touch.down && !flight) || stage.heldAt > t0) return void (flying = false)
        const t = Math.min(1, (now - t0) / ms)
        const eased = t >= 1 ? 1 : flight ? flightEase(t) : glideEase(t)
        window.scrollTo({ top: from + far * eased, behavior: 'instant' as ScrollBehavior })
        if (t < 1) anim = requestAnimationFrame(frame)
        else flying = false
      }
      anim = requestAnimationFrame(frame)
    }
    const gliding = () => flying || (aim !== null && performance.now() < aimUntil && Math.abs(window.scrollY - aim) > 2)
    /** the flight was turned back by the finger: once it lifts, the page goes back to the opening */
    let turnedBack = false
    /**
     * (a finger dragging on during the flight would pull the page against it: the page is the flight's; but one drawn
     * back up turns it round at once, never a lock: the flight stops where it is and, the finger lifted, the page goes back
     * up to the opening)
     */
    const hold = (e: TouchEvent) => {
      if (!flying) return follow(e)
      const t = e.touches[0]
      if (t && t.clientY - touch.y > 24) {
        cancelAnimationFrame(anim)
        flying = false
        turnedBack = true
        return
      }
      // (a swipe on down while the flight lands: the flight ends at once, at About's top, and the page is the finger's from
      // there. Left to land, the flight pulled the page back to About's top under the finger as it let go: a loop back, the
      // user's report of 18 Nov 2026)
      if (t && touch.y - t.clientY > 24) {
        cancelAnimationFrame(anim)
        flying = false
        aim = null
        // (About's top, where the white would have handed the page on: never the white itself, a blank screen)
        window.scrollTo({ top: Math.round(el.offsetTop + el.offsetHeight), behavior: 'instant' as ScrollBehavior })
        return
      }
      if (e.cancelable) e.preventDefault()
    }
    /** whether a swipe `dir` from `from` in `zone` goes to a stop of the stretch's (as `step` takes it), not on out freely */
    const pagedFor = (zone: Zone, from: number, dir: number, zones: Zone[]) => {
      const { stops } = zone
      const i = stops.indexOf(nearestOf(stops, from))
      if (dir > 0) return i < stops.length - 1 || zone.after !== null
      if (dir < 0) {
        if (zone.tour && i === stops.length - 1) return Boolean(back.current)
        if (i === 0) return zones.some((z) => z !== zone && z.after !== null && Math.abs(z.after - stops[0]) < 4)
      }
      return true
    }
    /**
     * the paged stretch a swipe `dir` from `from`, where the page goes freely, sets into within a screen (About's first part
     * from its top, the deck from the line before it, Tech Space back up from the applications): its stop that way
     */
    const entry = (zones: Zone[], from: number, dir: number) => {
      const vh = window.innerHeight
      for (const z of zones) {
        if (z.tour) continue
        const first = z.stops[0]
        const last = z.stops[z.stops.length - 1]
        // (within a screen and a half: from anywhere on a screen-tall section before it, the black statement before the
        // deck, a swipe goes on to the stretch, never left resting part way on its way there)
        if (dir > 0 && first > from + 3 && first - from <= vh * 1.6) return first
        if (dir < 0 && last < from - 3 && from - last <= vh * 1.6) return last
      }
      return null
    }
    /**
     * on About, past the tour (its last stop, About's top, where the flight lands): the page scrolls freely, any swipe the
     * browser's; at About's top itself, a swipe on down is too (back up is still the tour's, the way down in reverse)
     */
    const aboutFree = (zone: Zone, from: number, dir: number) => {
      if (!zone.tour) return false
      // (About's top: where the tour hands the page on, else its last stop)
      const top = zone.after ?? zone.stops[zone.stops.length - 1]
      return from > top + (dir < 0 ? AT_ABOUT : 4) || (dir > 0 && Math.abs(from - top) < 4)
    }
    /** the finger moving: on its first move, the swipe taken or left to the browser; taken, the page follows it */
    const follow = (e: TouchEvent) => {
      const t = e.touches[0]
      if (!t || !touch.down) return
      if (!decided) {
        decided = true
        const dy = touch.y - t.clientY
        const dx = touch.x - t.clientX
        // (two fingers, a mesh in hand, a sideways move, or a move that cannot be cancelled: the browser's)
        if (touch.multi || !e.cancelable || stage.heldAt >= touch.at || Math.abs(dx) > Math.abs(dy)) return
        // (a sheet or the menu over the page scrolls on its own: never taken)
        if ((e.target as Element | null)?.closest?.('dialog, [data-lenis-prevent]') || document.querySelector('dialog[open]')) return
        const dir = Math.sign(dy)
        // (a pull down at the very top of the page is the browser's own: its pull to refresh)
        if (dir < 0 && window.scrollY <= 1) return
        const zones = pagedZones(section.current ?? el)
        const zone = zoneAt(zones, touch.from, dir)
        // (landed on About's top by the flight, the tour's last stop: a swipe on down is the browser's, About scrolling
        // freely. Taken, a gentle one, too short to count, was glided back to About's top: the page looped back under the
        // finger, again and again, the user's report of 18 Nov 2026. Back up from there is still the tour's, the way down
        // in reverse)
        if (zone && aboutFree(zone, touch.from, dir)) return
        // (the browser's bar still showing: a swipe down the tour is the browser's, to slide it away; see `native`)
        if (dir > 0 && zone?.tour && barShowing()) {
          native = true
          return
        }
        // (a swipe in a stretch is always taken, even one that leaves it for where the page goes freely: left to the
        // browser, its fling ran on up through the sections above, each catching it as it passed, a jitter all the way)
        if (!zone && entry(zones, touch.from, dir) === null) return
        drag = { base: window.scrollY, y0: t.clientY }
      }
      if (!drag) return
      e.preventDefault()
      // (a mesh taken in hand meanwhile: the page stays where it is)
      if (stage.heldAt >= touch.at) return
      const to = Math.max(0, drag.base + (drag.y0 - t.clientY))
      if (Math.abs(to - window.scrollY) >= 0.5) window.scrollTo({ top: to, behavior: 'instant' as ScrollBehavior })
    }
    const start = (e: TouchEvent) => {
      drag = null
      decided = false
      native = false
      touch.multi = e.touches.length !== 1
      const t = e.touches[0]
      if (!t) return
      touch.down = true
      touch.y = t.clientY
      touch.x = t.clientX
      touch.t = e.timeStamp
      touch.at = performance.now()
      // (a swipe during a glide sets off from where that glide was going; but not once the page is on About, past the
      // flight's aim (the white, which hands the page on to About by itself): there it sets off from where the page is.
      // Set off from the white, a swipe on About counted as one in the tour and was glided back up to About's top, a loop
      // back, the user's report of 18 Nov 2026)
      const onAbout = window.scrollY >= el.offsetTop + el.offsetHeight - 4
      touch.from = gliding() && aim !== null && !(onAbout && aim < window.scrollY) ? aim : window.scrollY
    }
    const end = (e: TouchEvent) => {
      touch.down = false
      const taken = drag !== null
      drag = null
      // (a swipe left to the browser to slide its bar away: its fling runs out, then `settle` brings the page to a stop)
      if (native) {
        native = false
        return
      }
      const t = e.changedTouches[0]
      if (turnedBack) {
        turnedBack = false
        // (back to the line it set off from, as a swipe back from About comes out of the white to it)
        return glide(Math.round(el.offsetTop + PHONE_STOPS[PHONE_STOPS.length - 1] * screenH(el)))
      }
      if (touch.multi || !t || flying) return
      // a mesh taken in hand, or the white handing over to About, during this touch: not a swipe of the page
      if (stage.heldAt >= touch.at) return
      const dy = touch.y - t.clientY
      const dx = touch.x - t.clientX
      if (Math.abs(dx) > Math.abs(dy)) return
      const vh = window.innerHeight
      const speed = Math.abs(dy) / Math.max(1, e.timeStamp - touch.t)
      const sw = swipeOf()
      const dir = Math.abs(dy) > vh * sw.reach || (speed > sw.flick && Math.abs(dy) > 12) ? Math.sign(dy) : 0
      const zones = pagedZones(el)
      const zone = zoneAt(zones, touch.from, dir)
      // (`?pagerdebug`: each swipe's decision, for finding a loop back on a real phone)
      if (window.location.search.includes('pagerdebug')) {
        const w = window as Window & { __pager?: unknown[] }
        ;(w.__pager ??= []).push({ y: Math.round(window.scrollY), from: Math.round(touch.from), dir, dy: Math.round(dy), taken, zone: zone ? { stops: zone.stops, after: zone.after, tour: !!zone.tour } : null, flying, aim })
      }
      // (on About, past the tour: the browser's, nothing brought back to a stop)
      if (zone && aboutFree(zone, touch.from, dir)) return
      // (a swipe taken out of a stretch to where the page goes freely: the page has no fling of its own, so it goes on to
      // the next stretch's stop that way if one is within reach, else a screen on; one too small to count goes back to
      // the stop it set off from)
      if (taken && zone && !pagedFor(zone, touch.from, dir, zones)) {
        if (dir === 0) return glide(nearestOf(zone.stops, touch.from))
        const max = document.documentElement.scrollHeight - window.innerHeight
        return glide(entry(zones, touch.from, dir) ?? Math.min(max, Math.max(0, touch.from + dir * window.innerHeight)))
      }
      // (a swipe taken from where the page goes freely into a paged stretch: to the stretch's stop, however short the swipe
      // was; one too small to count, or turned back, back to where it set off)
      if (taken && !zone) return glide((dir !== 0 && entry(zones, touch.from, dir)) || touch.from)
      if (!zone) {
        // a swipe from where the page scrolls freely that has drawn it on into a paged stretch (the deck): to that
        // stretch's first stop going down, its last going up, never through it
        const into = zones.find((z) => !z.tour && zoneAt([z], window.scrollY, 0))
        if (into) glide(dir < 0 ? into.stops[into.stops.length - 1] : into.stops[0])
        // (otherwise the browser's own)
        return
      }
      step(zone, touch.from, dir, zones)
    }
    /** a swipe (or a wheel's turn) `dir` from `from` in a paged stretch: on to the stop that way, or back to the one it left */
    const step = (zone: Zone, from: number, dir: number, zones: Zone[]) => {
      const { stops } = zone
      const y = window.scrollY
      const i = stops.indexOf(nearestOf(stops, from))
      if (dir === 0) return glide(nearestOf(stops, y))
      if (dir > 0) {
        // the next stop on from where the swipe set off; past it already (a long drag), the next past where the page is;
        // on from the last, where the stretch hands the page on (or nowhere: the page goes on freely)
        if (i === stops.length - 1) return zone.after !== null ? glide(zone.after) : undefined
        // on from the tour's line: the flight through the cavity into the white, where About takes over
        if (zone.tour && i === stops.length - 2) return glide(Math.round(el.offsetTop + (PHONE_SCREENS - 1) * screenH(el)), true)
        const next = stops[i + 1]
        return glide(y > next + 4 ? (stops.find((s) => s > y + 4) ?? stops[stops.length - 1]) : next)
      }
      // back up from About's top into the tour: the way down, in reverse (About fades to the white, out of it into the
      // cavity), on up to the opening in one go
      if (zone.tour && i === stops.length - 1 && back.current) return back.current(stops[stops.length - 2])

      // back out of the first stop: to the last stop of the stretch that hands on to this one (Innovation's first part back
      // to the deck stacked whole, as the swipe down came), else the page goes on freely
      if (i === 0) {
        const before = zones.find((z) => z !== zone && z.after !== null && Math.abs(z.after - stops[0]) < 4)
        return before ? glide(before.stops[before.stops.length - 1]) : undefined
      }
      const prev = stops[i - 1]
      return glide(y < prev - 4 ? ([...stops].reverse().find((s) => s < y - 4) ?? stops[0]) : prev)
    }
    /*
     * A wheel or a trackpad on a phone-sized window (a desktop's phone view, a tablet with a trackpad), the same as a
     * swipe in a paged stretch: a turn of it (a notch, or a whole swipe of the pad, its momentum included) a stop. Left
     * to scroll freely there, it stopped wherever it ran out, in the white as often as not, a blank screen.
     */
    const wheelSeen = { at: -Infinity, dir: 0, size: 0, freshAt: -Infinity }
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || !e.deltaY) return
      // (the flight is under way: a wheel's turn neither stops it nor pulls the page against it)
      if (flying) return e.preventDefault()
      const dir = Math.sign(e.deltaY)
      const from = gliding() && aim !== null ? aim : window.scrollY
      const zones = pagedZones(el)
      const zone = zoneAt(zones, from, dir)
      if (!zone) return
      // (back up out of a stretch's first stop with no stretch before it to go to: the wheel scrolls the page freely)
      const first = Math.abs(nearestOf(zone.stops, from) - zone.stops[0]) < 4
      if (dir < 0 && first && !zone.tour && !zones.some((z) => z !== zone && z.after !== null && Math.abs(z.after - zone.stops[0]) < 4)) return
      e.preventDefault()
      // a new turn: after a pause, the other way, or (a trackpad's momentum still dying away) one markedly stronger than
      // the tail it lands on, never the tail itself
      const size = Math.abs(e.deltaY)
      const fresh = e.timeStamp - wheelSeen.at > 160 || dir !== wheelSeen.dir || (size >= 30 && size > wheelSeen.size * 2 && e.timeStamp - wheelSeen.freshAt > 260)
      wheelSeen.at = e.timeStamp
      wheelSeen.dir = dir
      wheelSeen.size = size
      if (!fresh || performance.now() - stage.heldAt < 400) return
      wheelSeen.freshAt = e.timeStamp
      step(zone, from, dir, zones)
    }
    /** a page come to rest inside a paged stretch between two of its stops (a fling run on into it): to the nearer */
    let quiet = 0
    const settle = () => {
      if (touch.down || gliding() || performance.now() - stage.heldAt < 1500) return
      const y = window.scrollY
      const zone = zoneAt(pagedZones(el), y, 0)
      // (come to rest on About, past the tour: left where it is)
      if (!zone || aboutFree(zone, y, 0)) return
      const near = nearestOf(zone.stops, y)
      if (Math.abs(near - y) > 3) glide(near)
    }
    /*
     * A page carried by its own momentum (a fling, a wheel or a trackpad from where it scrolls freely) into a paged stretch
     * (the deck) is caught at the stretch's first stop going down, its last going up, and held there a moment while the
     * momentum dies: it ran on through every card before, the whole deck stacked in one swipe
     */
    let lastY = window.scrollY
    const caught = { y: 0, until: 0 }
    const scrolled = () => {
      window.clearTimeout(quiet)
      quiet = window.setTimeout(settle, SWIPE.settle)
      const y = window.scrollY
      const was = lastY
      lastY = y
      if (performance.now() < caught.until) {
        if (Math.abs(y - caught.y) > 1) window.scrollTo({ top: caught.y, behavior: 'instant' as ScrollBehavior })
        lastY = caught.y
        return
      }
      // (a jump of a screen or more at once is a link or the menu, not momentum: never caught)
      if (touch.down || gliding() || Math.abs(y - was) > window.innerHeight * 0.9) return
      for (const z of pagedZones(el)) {
        if (z.tour) continue
        const first = z.stops[0]
        const last = z.stops[z.stops.length - 1]
        const at = was < first - 2 && y > first + 2 ? first : was > last + 2 && y < last - 2 ? last : null
        if (at === null) continue
        caught.y = at
        caught.until = performance.now() + 320
        window.scrollTo({ top: at, behavior: 'instant' as ScrollBehavior })
        lastY = at
        return
      }
    }
    window.addEventListener('touchstart', start, { passive: true })
    window.addEventListener('touchmove', hold, { passive: false })
    window.addEventListener('touchend', end, { passive: true })
    const cancel = () => {
      touch.down = false
      drag = null
    }
    window.addEventListener('touchcancel', cancel, { passive: true })
    window.addEventListener('scroll', scrolled, { passive: true })
    window.addEventListener('wheel', wheel, { passive: false })
    return () => {
      window.clearTimeout(quiet)
      window.removeEventListener('wheel', wheel)
      cancelAnimationFrame(anim)
      window.removeEventListener('touchstart', start)
      window.removeEventListener('touchmove', hold)
      window.removeEventListener('touchend', end)
      window.removeEventListener('touchcancel', cancel)
      window.removeEventListener('scroll', scrolled)
      probe.remove()
      bringBack()
    }
  }, [section, phone, back])
}

/**
 * A phone's tour where there is no 3D (no WebGL, or the scene failed): its film, recorded from the stage itself
 * (scripts/tour-film.mjs: the tour taken whole at each step of the scroll, its yellow ground and the wash into white with
 * it), played by the scroll as the 3D is: where the page is in the tour's screens, eased after the finger at the same
 * 9.5 a second, then the film sought to that step's frame. Both ways, at any pace; it holds where the page holds. The
 * whole film is fetched first (behind the loading screen), so any frame is at hand at once.
 * (It replaced a single still, the screens after it bare yellow: 24 Nov 2026, the user's.)
 */
const TOUR_FILM = { src: '/video/tour/tour.mp4', poster: '/video/tour/tour.jpg', per: 48, to: 3.9, fps: 30 }

function HeroFilm({ section }: { section: RefObject<HTMLElement | null> }) {
  const video = useRef<HTMLVideoElement>(null)
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    let url = ''
    let live = true
    const held = opening()
    if (held) builds.waiting++
    const let_go = () => {
      if (held) builds.waiting = Math.max(0, builds.waiting - 1)
    }
    fetch(TOUR_FILM.src)
      .then((r) => r.blob())
      .then((b) => {
        if (!live) return
        url = URL.createObjectURL(b)
        setSrc(url)
      })
      .catch(() => live && setSrc(TOUR_FILM.src))
      .finally(let_go)
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [])
  useEffect(() => {
    const el = section.current
    const v = video.current
    if (!el || !v || !src) return
    v.muted = true
    // (decoded once, so the first seek paints: some browsers show nothing of a film never played)
    const prime = () => void v.play().then(() => v.pause()).catch(() => {})
    v.addEventListener('loadeddata', prime, { once: true })
    let raf = 0
    let last = performance.now()
    let at = -1
    let shown = true
    // (the frame for a place in the tour: a step of the film's, landed inside it, never on its edge)
    const timeAt = (a: number) => (Math.round(Math.min(TOUR_FILM.to, a) * TOUR_FILM.per) + 0.3) / TOUR_FILM.fps
    const tick = (now: number) => {
      raf = 0
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const r = el.getBoundingClientRect()
      const target = Math.min(PHONE_SCREENS, Math.max(0, -r.top / screenH(el)))
      at = at < 0 || prefersReducedMotion() ? target : damp(at, target, 9.5, dt)
      if (Math.abs(at - target) < 1e-4) at = target
      const on = r.bottom > 1
      if (on !== shown) v.style.visibility = (shown = on) ? '' : 'hidden'
      const t = timeAt(at)
      if (on && v.readyState >= 1 && !v.seeking && Math.abs(v.currentTime - t) > 0.5 / TOUR_FILM.fps) v.currentTime = t
      if (at !== target || v.seeking) raf = requestAnimationFrame(tick)
    }
    const kick = () => {
      if (!raf) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }
    kick()
    v.addEventListener('loadedmetadata', kick)
    v.addEventListener('seeked', kick)
    window.addEventListener('scroll', kick, { passive: true })
    window.addEventListener('resize', kick)
    return () => {
      cancelAnimationFrame(raf)
      v.removeEventListener('loadeddata', prime)
      v.removeEventListener('loadedmetadata', kick)
      v.removeEventListener('seeked', kick)
      window.removeEventListener('scroll', kick)
      window.removeEventListener('resize', kick)
    }
  }, [section, src])
  return <video ref={video} className="hero__film" src={src} poster={TOUR_FILM.poster} muted playsInline preload="auto" aria-hidden="true" disablePictureInPicture />
}

export function Hero() {
  const section = useRef<HTMLElement>(null)
  const open = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const failed = useStageValue('failed')
  useStageRegion(section, () => 'hero')
  useOrbitDrag(open)
  const compact = useIsCompact()
  useTour(section, setAt, compact)
  const curtain = useRef<HTMLDivElement>(null)
  const back = useRef<((to: number) => void) | null>(null)
  // (a phone: the tour alone goes a screen a swipe, and from its line one swipe flies through the cavity and the white to
  // About by itself, under the white's curtain; from About on the page scrolls natively, as veedo.space: pagedZones)
  useWhiteHandoff(section, curtain, compact, back)
  useSwipePager(section, compact, back)

  // the scroll cue starts the tour: one screen down
  const start = () => {
    const el = section.current
    if (!el) return
    scrollToY(el.offsetTop + window.innerHeight)
  }
  const state = (i: number) => (at === i ? 'is-active' : at > i ? 'is-seen' : '')

  return (
    <>
      {/* the tour scrolls freely, both ways (the scroll is the animation), down into the cavity and on through the white
          to About's first view; on a phone the finger moves it natively, the mesh in step with it */}
      <section ref={section} className="hero" aria-labelledby="hero-title" data-pass-screen={(compact ? PHONE_SCREENS : SCREENS) - 1} data-free-scroll="">
        <div ref={open} className={`hero__screen hero__screen--open scene ${state(0)}`} data-screen="yellow">
          {failed && !compact && <img className="hero__still" src="/img/stills/home-hero.webp" alt="" />}
          <div className="hero__copy">
            {/* on scroll the headline drifts into the mesh and dissolves (--p) */}
            <Lines as="h1" id="hero-title" className="hero__title" lines={['Introducing', 'RTARIUM.']} />
            <div className="hero__sub">
              <p className="hero__lede rv" style={{ '--i': 2 } as CSSProperties}>
                A three-dimensional basalt mesh for advanced concrete applications.
              </p>
              <Link to="/contact" className="explore rv" style={{ '--i': 3 } as CSSProperties}>
                <span className="explore__label">Talk to our team</span>
                <span className="explore__cell" aria-hidden="true">
                  <svg viewBox="0 0 20 20" width="20" height="20">
                    <path d="M3 10h13M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                </span>
              </Link>
            </div>
          </div>
          <div className="hero__scroll">
            <button type="button" className="cue rv" style={{ '--i': 4 } as CSSProperties} onClick={start} aria-label="Scroll to explore: start the tour of the mesh">
              <span className="cue__track" aria-hidden="true">
                <i />
              </span>
              <span className="cue__text">Scroll to explore</span>
            </button>
          </div>
        </div>

        <div className={`hero__screen hero__screen--built scene ${state(1)}`} data-screen="yellow">
          <div className="hero__say hero__say--br">
            <Lines slab lines={['Two basalt faces,', 'woven as one.']} />
          </div>
        </div>

        <div className={`hero__screen hero__screen--inside scene ${state(2)}`} data-screen="yellow">
          <div className="hero__say hero__say--tr">
            <Lines slab lines={['An open core', 'for concrete.']} />
          </div>
        </div>

        {/* a phone: the flight on along the cavity, through the mesh, the words gone and nothing named */}
        {compact && <div className={`hero__screen hero__screen--flight scene ${state(3)}`} data-screen="yellow" />}

        {/* on through the cavity into white light, and out of it onto the mesh: the 3D alone, no words */}
        <div className={`hero__screen scene ${state(compact ? 4 : 3)}`} data-screen="yellow" />
      </section>
      {/* the cavity's points, named on a wide screen only */}
      {!compact &&
        POINTS.map((t, i) => (
          <StageLabel key={t.anchor} anchor={t.anchor} column={0.24} className="pin--point">
            <span className="pin__n num">0{i + 1}</span>
            <span className="pin__name">{t.name}</span>
          </StageLabel>
        ))}
      <CavityDimension />
      {/* a phone with no 3D: the tour's film, played by the scroll (HeroFilm) */}
      {failed && compact && <HeroFilm section={section} />}
      {/* a phone's hand-over from the white to About (useWhiteHandoff) */}
      {compact && <div ref={curtain} className="hero__curtain" aria-hidden="true" />}
    </>
  )
}

function CavityDimension() {
  const t = useStageValue('thickness')
  return (
    <StageLabel anchor="tour-gap" span="tour-gap-b" wideOnly>
      {t} mm
    </StageLabel>
  )
}
