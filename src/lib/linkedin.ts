import { clearCookie } from './consent'
import { LIVE } from './live'
import type { MarketingEvent, Platform } from './marketing'

/**
 * The LinkedIn Insight Tag, one of the ad platforms behind src/lib/marketing.ts. LinkedIn's own base code, loaded only
 * once the visitor accepts (the same one answer as Google Analytics and the Meta Pixel), with these differences:
 *
 * - Its `<noscript>` image is left out: it would report a visit before, and without, any answer.
 * - Page views are LinkedIn's own: its script counts the page it is loaded on and each later move the site makes.
 * - Conversions (an enquiry sent, the data sheet downloaded, a contact link used) are sent for the event-specific
 *   conversions created in Campaign Manager, by their IDs in CONVERSIONS; everything else is page views only.
 *   (Retargeting audiences on LinkedIn are built from page addresses, which LinkedIn records itself.)
 * - LinkedIn has no switch to tell its script to stop. Withdrawing removes its first-party cookies and stops every
 *   conversion; if its script was already running on this page, the page is reloaded once so it is gone (the visitor
 *   stays on the same page).
 * - Off the real site (localhost, a preview address) LinkedIn's script is not loaded; every call is logged as
 *   `[linkedin]`.
 * - With no Partner ID set, LinkedIn is off entirely.
 */

/** the Insight Tag's Partner ID (Campaign Manager, Signals manager, Insight Tag) */
export const LINKEDIN_PARTNER_ID: string = (import.meta.env.VITE_LINKEDIN_PARTNER_ID as string | undefined) || '11512657'
const SRC = 'https://snap.licdn.com/li.lms-analytics/insight.min.js'

/** event-specific conversions created in Campaign Manager (RTARIUM ad account 560954386), by what happened on the site */
const CONVERSIONS: Partial<Record<MarketingEvent['kind'], number>> = {
  // "RTARIUM - Enquiry sent (website form)", category Lead
  lead: 33557833,
  // "RTARIUM - Brochure or datasheet download", category Download
  download: 33557841,
  // "RTARIUM - Contact link (email, phone, WhatsApp)", category Contact
  contact: 33557849,
}

/** LinkedIn's first-party cookies on this site, removed when a visitor withdraws */
const COOKIES = ['li_fat_id', 'li_giant', 'ln_or']

type Lintrk = ((action: string, data?: unknown) => void) & { q?: unknown[][] }
const w = window as unknown as { lintrk?: Lintrk; _linkedin_partner_id?: string; _linkedin_data_partner_ids?: string[] }

let loaded = false
let stopped = false

/** LinkedIn's base code: the partner ID, a queue its script plays back, and the script */
function load() {
  if (loaded) return
  loaded = true
  w._linkedin_partner_id = LINKEDIN_PARTNER_ID
  w._linkedin_data_partner_ids = w._linkedin_data_partner_ids || []
  w._linkedin_data_partner_ids.push(LINKEDIN_PARTNER_ID)
  if (!w.lintrk) {
    const q: unknown[][] = []
    const f = ((a: string, b?: unknown) => {
      q.push([a, b])
    }) as Lintrk
    f.q = q
    w.lintrk = f
  }
  const s = document.createElement('script')
  s.async = true
  s.src = SRC
  document.head.appendChild(s)
}

export const linkedin: Platform = {
  name: 'LinkedIn',

  start() {
    if (!LINKEDIN_PARTNER_ID) return
    stopped = false
    if (!LIVE) {
      console.debug('[linkedin]', 'load', SRC, '(not on this host)', 'partner', LINKEDIN_PARTNER_ID)
      return
    }
    load()
  },

  stop() {
    const wasRunning = loaded && !stopped
    stopped = true
    for (const c of COOKIES) clearCookie(c)
    // (no way to switch its script off: a page it was running on is reloaded, so it is gone)
    if (wasRunning) window.location.reload()
  },

  send(e: MarketingEvent) {
    if (!LINKEDIN_PARTNER_ID || stopped) return
    const conversion = CONVERSIONS[e.kind]
    if (!conversion) return
    if (!LIVE) return console.debug('[linkedin]', 'track', { conversion_id: conversion })
    w.lintrk?.('track', { conversion_id: conversion })
  },
}
