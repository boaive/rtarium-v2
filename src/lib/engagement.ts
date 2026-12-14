import { consentGranted, subscribeConsent } from './consent'

/**
 * Active engagement: one clock for the whole site, for every measurement that counts time (sections, milestones).
 *
 * - A second counts only while the tab is in front (`visibilityState` visible) and the visitor has done something in
 *   the last IDLE_MS (a pointer, key, wheel, touch or scroll). A page left open in the background, or untouched on a
 *   screen, adds nothing. This is the same idea as Google's own "engagement time", kept here so sections and
 *   thresholds can use it.
 * - It runs only once the visitor has accepted, and stops when they withdraw.
 * - Listeners get one call a second while the visitor is active (`onActiveSecond`), never in the background, so
 *   nothing is sent on a timer: each measurement sends at its own moments (a section left, a threshold crossed).
 * - The visit's total (for the 30 / 90 / 180 s thresholds) is kept for the open tab (sessionStorage, after Accept
 *   only), so a reload does not start it again.
 */

const IDLE_MS = 30_000
const TOTAL_KEY = 'rtarium:active'

let lastInput = 0
let timer = 0
let total = 0
const listeners = new Set<(total: number) => void>()

const markInput = () => {
  lastInput = performance.now()
}
const INPUTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'] as const

/** the visitor is here: the tab is in front and they did something in the last 30 s */
export const isActive = () => document.visibilityState === 'visible' && performance.now() - lastInput < IDLE_MS

/** seconds of active engagement this visit (this tab), after Accept */
export const activeTotal = () => total

/** one call per active second, with the visit's total; returns a stop */
export function onActiveSecond(l: (total: number) => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

function readTotal() {
  try {
    return Number(window.sessionStorage.getItem(TOTAL_KEY)) || 0
  } catch {
    return 0
  }
}

function tick() {
  if (!isActive()) return
  total += 1
  if (total % 5 === 0)
    try {
      window.sessionStorage.setItem(TOTAL_KEY, String(total))
    } catch {}
  for (const l of listeners) l(total)
}

function run() {
  if (timer) return
  total = readTotal()
  // (arriving counts as activity: someone who just opened or accepted is here)
  markInput()
  for (const e of INPUTS) window.addEventListener(e, markInput, { passive: true, capture: true })
  document.addEventListener('visibilitychange', markInput)
  timer = window.setInterval(tick, 1000)
}

function halt() {
  if (!timer) return
  window.clearInterval(timer)
  timer = 0
  for (const e of INPUTS) window.removeEventListener(e, markInput, { capture: true })
  document.removeEventListener('visibilitychange', markInput)
  try {
    window.sessionStorage.removeItem(TOTAL_KEY)
  } catch {}
  total = 0
}

/** called once, as the site starts */
export function startEngagement() {
  const apply = () => (consentGranted() ? run() : halt())
  apply()
  subscribeConsent(apply)
}
