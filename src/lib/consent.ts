import { useSyncExternalStore } from 'react'

/**
 * The visitor's answer to the cookie notice, for Google Analytics. Nothing optional runs until it is "granted";
 * "denied" or no answer leaves the page untouched.
 *
 * - The answer is kept in this browser only, under `rtarium:consent`, as the bare word "granted" or "denied": the same
 *   form the site has always used, so answers already given still count and an earlier version of the site reads them.
 * - When the notice starts to cover something new (an ad platform, a new purpose), the answer must be asked again:
 *   that release stores a versioned answer instead, and treats this bare word as no answer.
 * - The answer can be changed at any time ("Cookie settings" in the footer, "Change my choice" on the privacy page).
 *   Whoever runs tracking subscribes here, and starts or stops it as the answer changes.
 */

const KEY = 'rtarium:consent'

export type Choice = 'granted' | 'denied' | null
type State = { choice: Choice; open: boolean }

function read(): Choice {
  try {
    const v = window.localStorage.getItem(KEY)
    return v === 'granted' || v === 'denied' ? v : null
  } catch {
    return null
  }
}

function save(choice: 'granted' | 'denied') {
  try {
    window.localStorage.setItem(KEY, choice)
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

/** the visitor accepts analytics */
export function acceptTracking() {
  save('granted')
  set({ choice: 'granted', open: false })
}

/** the visitor declines, or withdraws an earlier acceptance: analytics stops and its cookies are removed */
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
