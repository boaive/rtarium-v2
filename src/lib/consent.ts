import { useSyncExternalStore } from 'react'

/**
 * The visitor's one answer to the cookie notice, covering both optional kinds of tracking: analytics (Google Analytics)
 * and advertising measurement (the Meta Pixel; later LinkedIn, Google Ads). Nothing optional runs until it is
 * "granted"; "denied" or no answer leaves the page untouched.
 *
 * - The answer is kept in this browser only, with the version of the notice it was given to and the day.
 * - CONSENT_VERSION goes up whenever the notice starts to cover something new (a new platform, a new purpose). Every
 *   answer given to an older notice then counts as no answer, and the notice asks again. Version 1 was the
 *   Google-only notice (stored as the bare word "granted" or "denied").
 * - The answer can be changed at any time ("Cookie settings" in the footer, "Change my choice" on the privacy page).
 *   Whoever runs tracking subscribes here, and starts or stops it as the answer changes.
 */

export const CONSENT_VERSION = 2
const KEY = 'rtarium:consent'

export type Choice = 'granted' | 'denied' | null
type State = { choice: Choice; open: boolean }
type Saved = { v: number; choice: 'granted' | 'denied'; day: string }

function read(): Choice {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as Partial<Saved>
    // an answer to an older notice (or anything unreadable, such as version 1's bare word) is no answer
    if (saved?.v !== CONSENT_VERSION) return null
    return saved.choice === 'granted' || saved.choice === 'denied' ? saved.choice : null
  } catch {
    return null
  }
}

function save(choice: 'granted' | 'denied') {
  const saved: Saved = { v: CONSENT_VERSION, choice, day: new Date().toISOString().slice(0, 10) }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(saved))
  } catch {}
}

let state: State = { choice: read(), open: false }
const listeners = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

export const subscribeConsent = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const getConsent = () => state
/** the notice shows until the visitor has answered, and again whenever "Cookie settings" is chosen */
export function useConsent() {
  return useSyncExternalStore(subscribeConsent, getConsent, getConsent)
}

/** the visitor accepts analytics and advertising measurement */
export function acceptTracking() {
  save('granted')
  set({ choice: 'granted', open: false })
}

/** the visitor declines, or withdraws an earlier acceptance: everything optional stops and its cookies are removed */
export function declineTracking() {
  save('denied')
  set({ choice: 'denied', open: false })
}

export const openConsentSettings = () => set({ open: true })
export const closeConsentSettings = () => set({ open: false })

export const consentGranted = () => state.choice === 'granted'

/** a first-party cookie removed from this host and every parent domain it could have been set on */
export function clearCookie(name: string) {
  const parts = window.location.hostname.split('.')
  const domains = ['', window.location.hostname]
  for (let i = 1; i < parts.length - 1; i++) domains.push('.' + parts.slice(i).join('.'))
  for (const d of domains) document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`
}
