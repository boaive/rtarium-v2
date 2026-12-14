import { areaOf, applicationOf } from '../content/areas'
import { consentGranted, getConsent, subscribeConsent } from './consent'
import { linkedin } from './linkedin'
import { meta } from './meta'

/**
 * Advertising measurement: the one place between the site and the ad platforms (Meta and LinkedIn now; Google Ads
 * later), behind the same consent as Google Analytics (src/lib/consent.ts).
 *
 * - The site says what happened, in its own words (`MarketingEvent`). Each platform turns that into its own event, so
 *   adding a platform is one more `Platform` in PLATFORMS, and no trigger on the site changes.
 * - Nothing is sent, and no platform's script is loaded, until the visitor accepts. Withdrawing stops every platform
 *   and removes its cookies.
 * - Each event is sent once: a page view once per page opened (a move to another page and back is a new view, as in
 *   Google Analytics; a change of answer on the same page is not), a contact once per method on a page, the start of
 *   an enquiry once per page, and a lead once per enquiry reference.
 * - Every event carries an ID. A lead's is `lead.<reference>`, which the server also knows, so a Conversions API
 *   event sent later from the Worker for the same enquiry is counted once, not twice.
 * - No personal data goes into an event: no form content, no name, email or phone (not even hashed), only what
 *   happened, the page's application area and, for a lead, the area of interest chosen from the form's fixed list.
 */

export type ContactMethod = 'email' | 'phone' | 'whatsapp'

export type MarketingEvent =
  | { kind: 'page' }
  | { kind: 'application'; name: string; area: string }
  | { kind: 'contact'; method: ContactMethod; location: string; area?: string }
  | { kind: 'enquiry_start'; area?: string }
  | { kind: 'lead'; interest?: string }
  /** active engagement this visit reached 30, 90 or 180 s (src/lib/engagement.ts) */
  | { kind: 'engaged'; seconds: number }
  /** a section was read for 15 s of active time on one page */
  | { kind: 'section_engaged'; section: string; area?: string }
  /** a third distinct page this visit */
  | { kind: 'multi_page'; pages: number }
  /** technical content: the data sheet, or a technical section read for 15 s */
  | { kind: 'technical_interest'; via: string; area?: string }
  /** a step towards contact: a contact link, the enquiry form started, a download */
  | { kind: 'high_intent'; via: string; area?: string }
  /** a file (the data sheet) was downloaded */
  | { kind: 'download'; name: string; location: string; area?: string }

/** an ad platform: started when the visitor accepts (loading its script once), stopped when they withdraw */
export interface Platform {
  readonly name: string
  // (a platform's ad click ID, which the address loses on the first move to another page, is read from
  // src/lib/arrival.ts: the one place the arrival's address is read)
  start(): void
  stop(): void
  send(event: MarketingEvent, eventId: string): void
}

const PLATFORMS: Platform[] = [meta, linkedin]

/** the page being shown: its path and a count that goes up each time another page opens */
let page = { path: '', seq: 0 }
/** what has gone out on this load, so nothing is sent twice */
const sent = new Set<string>()

/** each platform on its own: one that fails (or is blocked) never stops another, or the page */
function each(fn: (p: Platform) => void) {
  for (const p of PLATFORMS) {
    try {
      fn(p)
    } catch {}
  }
}

function emit(event: MarketingEvent, key: string, eventId: string) {
  if (!consentGranted() || sent.has(key)) return
  sent.add(key)
  each((p) => p.send(event, eventId))
}

const randomId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
const idFor = (kind: string) => `${kind}.${randomId()}`

/** another page has opened (the router's path, without its trailing slash) */
export function notePage(path: string) {
  if (path === page.path) return
  page = { path, seq: page.seq + 1 }
}

/* ---- once a visit: kept for the open tab (sessionStorage), after Accept only ------------------------------------ */

const VISIT = 'rtarium:signals'
const PAGES = 'rtarium:pages'

function readList(key: string): string[] {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(key) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}
function addTo(key: string, item: string, max = 50) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify([...readList(key), item].slice(-max)))
  } catch {}
}

/** a signal sent at most once a visit (this tab), whatever reloads happen */
function oncePerVisit(event: MarketingEvent, key: string) {
  if (!consentGranted() || readList(VISIT).includes(key)) return
  addTo(VISIT, key)
  emit(event, `visit:${key}`, idFor(event.kind))
}

/** the page view, sent with Google Analytics' own; on an application page, that it was viewed and which area it is in */
export function marketingPage() {
  const app = applicationOf(page.path)
  emit({ kind: 'page' }, `page:${page.seq}`, idFor('page'))
  if (app) emit({ kind: 'application', ...app }, `application:${page.seq}`, idFor('view'))
  // distinct pages this visit: the third one is a multi-page visit
  if (consentGranted() && !readList(PAGES).includes(page.path)) addTo(PAGES, page.path)
  const pages = readList(PAGES).length
  if (pages >= 3) oncePerVisit({ kind: 'multi_page', pages }, 'multi_page')
}

/** active engagement this visit crossed 30, 90 or 180 s */
export const marketingEngaged = (seconds: number) => oncePerVisit({ kind: 'engaged', seconds }, `engaged:${seconds}`)

/** a section read for 15 s of active time on this page; a technical one is also technical interest */
export function marketingSectionEngaged(section: string, technical: boolean) {
  const area = areaOf(page.path)
  emit({ kind: 'section_engaged', section, area }, `section:${page.seq}:${section}`, idFor('section'))
  if (technical) oncePerVisit({ kind: 'technical_interest', via: 'section', area }, 'technical_interest')
}

const highIntent = (via: string) => oncePerVisit({ kind: 'high_intent', via, area: areaOf(page.path) }, 'high_intent')

/** a file was downloaded (the data sheet): a download, technical interest and high intent */
export function marketingDownload(name: string, location: string) {
  const area = areaOf(page.path)
  emit({ kind: 'download', name, location, area }, `download:${page.seq}:${name}`, idFor('download'))
  oncePerVisit({ kind: 'technical_interest', via: 'download', area }, 'technical_interest')
  highIntent('download')
}

/** an email (later a phone or WhatsApp) link was used; `location` is header, footer, page or dialog */
export function marketingContact(method: ContactMethod, location: string) {
  emit({ kind: 'contact', method, location, area: areaOf(page.path) }, `contact:${page.seq}:${method}`, idFor('contact'))
  highIntent('contact')
}

/** the visitor started on the enquiry form */
export function marketingEnquiryStart() {
  emit({ kind: 'enquiry_start', area: areaOf(page.path) }, `enquiry_start:${page.seq}`, idFor('enquiry'))
  highIntent('enquiry_start')
}

/* ---- leads: once per enquiry, even across a reload of the tab ---------------------------------------------------- */

const LEADS = 'rtarium:leads'

/** an enquiry reference already reported on this tab (a resent enquiry gets the same reference from the server) */
export const leadReported = (ref: string | undefined) => !!ref && leadsSent().includes(ref)

function leadsSent(): string[] {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(LEADS) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** the server confirmed the enquiry: its reference (the same one for a resent enquiry) makes the lead's ID */
export function marketingLead(ref: string | undefined, interest?: string) {
  if (!consentGranted()) return
  const safe = ref && /^[A-Za-z0-9-]{1,40}$/.test(ref) ? ref : undefined
  if (safe && leadsSent().includes(safe)) return
  emit({ kind: 'lead', interest }, safe ? `lead:${safe}` : `lead:${page.seq}`, safe ? `lead.${safe}` : idFor('lead'))
  if (safe)
    try {
      window.sessionStorage.setItem(LEADS, JSON.stringify([...leadsSent(), safe].slice(-20)))
    } catch {}
}

/* ---- consent ----------------------------------------------------------------------------------------------------- */

/** called once, as the site starts: a visitor who already accepted is measured from the first page */
export function startMarketing() {
  let was = getConsent().choice
  if (was === 'granted') each((p) => p.start())
  else if (was === 'denied') each((p) => p.stop())
  subscribeConsent(() => {
    const now = getConsent().choice
    if (now === was) return
    was = now
    if (now === 'granted') each((p) => p.start())
    else if (now === 'denied') {
      // what was kept for this visit goes with the answer
      for (const k of [VISIT, PAGES, LEADS])
        try {
          window.sessionStorage.removeItem(k)
        } catch {}
      each((p) => p.stop())
    }
  })
}
