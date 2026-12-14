import { arrival, campaignTagsOf, markReported, wasReported } from './arrival'
import { clearCookie, consentGranted, getConsent, subscribeConsent } from './consent'
import { LIVE } from './live'
import { applicationOf } from '../content/areas'
import { onActiveSecond } from './engagement'
import { leadReported, marketingContact, marketingDownload, marketingEngaged, marketingEnquiryStart, marketingLead, marketingSectionEngaged, type ContactMethod } from './marketing'
import { withSlash } from './url'

/**
 * Google Analytics 4, behind the visitor's consent (src/lib/consent.ts: one answer covers analytics and advertising
 * measurement).
 *
 * - Google's script is not loaded, and nothing is sent, until the visitor accepts. A refusal (or no answer) leaves the
 *   page exactly as it was.
 * - It runs only on the real site. On localhost or a preview address the same calls are logged to the console instead
 *   (`[analytics]`), so a test never reaches the real property.
 * - Page views are sent by hand, once per route (the site is one page that changes its address without reloading), so
 *   switch off "Page changes based on browser history events" under Enhanced measurement in the data stream, or each
 *   move would count twice.
 * - No personal data goes into an event: no form content, no email address, only what happened and where.
 * - The same triggers (an email link, the enquiry form's start, an enquiry sent) also tell the ad platforms
 *   (src/lib/marketing.ts), which keep their own count and send nothing twice.
 */

/** the data stream's Measurement ID (public: it is in every page that uses it) */
export const GA_ID = 'G-RXZTHDP3YP'

// the consent store moved to src/lib/consent.ts; these stay here for code that still imports them from analytics
export { closeConsentSettings, getConsent, openConsentSettings, subscribeConsent, useConsent, type Choice } from './consent'

const w = window as unknown as Record<string, unknown> & { dataLayer?: unknown[] }

/* ---- the Google tag ---------------------------------------------------------------------------- */

let loaded = false
/**
 * the tag's own first page view off (above), and no Google signals or ad personalisation: the privacy notice covers
 * analytics only, so nothing goes to Google's advertising services (doubleclick.net, google.com/ads), and the site's
 * policy (scripts/write-headers.mjs) would block it anyway
 */
const NO_EXTRAS = { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false }

// gtag.js reads the `arguments` object itself, so the call has to be pushed as one (not as an array)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function send(..._call: unknown[]) {
  // eslint-disable-next-line prefer-rest-params
  const call = arguments
  ;(w.dataLayer ??= []).push(call)
  if (!LIVE) console.debug('[analytics]', ...Array.from(call))
}

function load() {
  if (loaded) return
  loaded = true
  w.dataLayer = w.dataLayer || []
  // page views are sent by hand (trackPage), so the tag's own first one is off. It has to be said before the tag
  // loads as well as in `config`: the tag's settings in Google's admin otherwise send their own page view as it loads
  // (counting the first page twice, and with the address as it stands, which has lost the campaign tags if the visitor
  // moved on before accepting)
  // Google's own consent settings: analytics only. The property is linked to Google Ads, which would otherwise make the
  // tag set Google Ads' cookie (_gcl_au) and ping its advertising services; the visitor agreed to analytics only
  send('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
  send('set', NO_EXTRAS)
  send('js', new Date())
  send('config', GA_ID, NO_EXTRAS)
  if (!LIVE) return
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`
  document.head.appendChild(s)
}

/** Google's cookies for this property, removed when a visitor who had accepted changes their mind */
function clearCookies() {
  // (and Google Ads' _gcl_au, in case an earlier version of the site let the tag set it)
  for (const n of ['_ga', `_ga_${GA_ID.replace('G-', '')}`, '_gcl_au']) clearCookie(n)
}

/** the visitor accepted: Google is switched on and its script loaded (once) */
function enable() {
  w[`ga-disable-${GA_ID}`] = false
  load()
}

/** the visitor declined or withdrew: Google's own switch, so the tag sends nothing even if it is already on the page */
function disable() {
  w[`ga-disable-${GA_ID}`] = true
  clearCookies()
}

/* ---- what is measured ------------------------------------------------------------------------- */

export const granted = consentGranted

/** which part of the site a path belongs to, so reports can be read by section (an address that is no page is "not-found") */
const GROUPS = new Set(['facade-cladding', 'advanced-flooring', 'wall-panels', 'contact', 'privacy'])
export function sectionOf(path: string) {
  if (path === '/') return 'home'
  const first = path.split('/')[1] ?? ''
  return GROUPS.has(first) ? first : 'not-found'
}

/** a page view has gone out: the arrival's campaign has been reported (on this load, or before a reload of this tab) */
let attributed = wasReported()
/**
 * the arrival's ad details (ad, ad set, placement: src/lib/arrival.ts), which Google has no field for: with every
 * event from the first page view on, so a lead can be read by the ad that brought it (event-scoped custom dimensions)
 */
const adDetails: Record<string, string> = { ...arrival.ad }

/**
 * The campaign tags a shared link may carry ("?utm_source=linkedin&utm_medium=social&utm_campaign=launch"), and nothing
 * else of the query (src/lib/arrival.ts lists them). The page's own address, or, for the first page view of the visit,
 * the arrival's: the router drops the query on its first move, so a visitor who accepted only after moving on (or
 * reloaded a later page: src/lib/arrival.ts keeps the tags in the tab's history) would otherwise be counted as direct.
 * The arrival's tags go out once a visit, not again on a reload.
 */
function campaignQuery() {
  const now = campaignTagsOf(window.location.search)
  const tags = Object.keys(now).length || attributed ? now : arrival.campaign
  const q = new URLSearchParams(tags as Record<string, string>).toString()
  return q ? `?${q}` : ''
}

/**
 * one page view: the path (never the hash or any query but the campaign tags, so reports can tell where a visitor came
 * from), the page's own title, and its section. A page is always reported by the address the server serves, with its
 * trailing slash (`/contact/`), as its canonical and Cloudflare's analytics name it: reports once counted the same page
 * twice, with and without it.
 */
export function trackPage(path: string) {
  if (!granted()) return
  const at = withSlash(path)
  const location = `${window.location.origin}${at}${campaignQuery()}`
  const app = applicationOf(path)
  attributed = true
  markReported()
  // (every event after it on this page, clicks, sections and the form, is reported on the same address)
  send('set', { page_location: location, page_path: at })
  send('event', 'page_view', {
    ...adDetails,
    page_location: location,
    page_path: at,
    page_title: document.title,
    content_group: sectionOf(path),
    // an application page: which one and its area, so interest can be read by campaign
    ...(app ? { application_name: app.name, application_area: app.area } : {}),
  })
}

/** an event with no personal data in it */
export function track(name: string, params: Record<string, string | number | boolean> = {}) {
  if (!granted()) return
  send('event', name, { ...adDetails, ...params })
}

/**
 * an enquiry reached the team: Google's own "lead" event, marked as a key event in the property; and the ad platforms'
 * Lead, once per enquiry reference (the server's, the same one for a resent enquiry)
 */
export function trackEnquiry(interest?: string, ref?: string) {
  // (the same enquiry sent again, a retry after a lost answer or a double send, is one lead, as on the ad platforms)
  if (!leadReported(ref)) track('generate_lead', { method: 'enquiry_form', ...(interest ? { interest } : {}) })
  marketingLead(ref, interest)
}

/** the enquiry form: where in it a visitor got to, and what stopped them (field names and steps only, never what was typed) */
export function trackForm(name: 'form_start' | 'form_step' | 'form_error' | 'form_send_failed', params: Record<string, string | number> = {}) {
  track(name, { page_path: window.location.pathname, ...params })
  if (name === 'form_start') marketingEnquiryStart()
}

/** a page that does not exist was asked for (the address is the path only) */
export const trackNotFound = () => track('not_found', { page_path: window.location.pathname })

/** a script error on the page, at most three a visit, with no addresses or personal data in it */
let errors = 0
export function startErrorReport() {
  window.addEventListener('error', (e) => {
    // ("Script error." is all a browser tells of an error in another site's script, Google's or Meta's: nothing to act on)
    if (!granted() || errors >= 3 || !e.message || e.message === 'Script error.') return
    errors++
    track('exception', { description: clean(e.message, 100), fatal: false, page_path: window.location.pathname })
  })
}

/* ---- sections and clicks ---------------------------------------------------------------------- */

const clean = (s: string | null | undefined, max = 80) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

/** a section's name as a reader knows it: its heading, else its label (stepped chapters have no heading), else its id; the footer is "Footer" */
export function sectionName(el: Element, i = 0) {
  if (el.tagName === 'FOOTER') return 'Footer'
  const h = el.querySelector<HTMLElement>('h1, h2')
  return clean(h ? wordsOf(h) : '') || clean(el.getAttribute('aria-label')) || el.id || `Section ${i + 1}`
}

/** the words under an element as they were written (not as the page's CSS shouts them), pictures by their description */
function wordsOf(n: Node): string {
  if (n.nodeType === 3) return n.textContent ?? ''
  if (!(n instanceof Element) || n.getAttribute('aria-hidden') === 'true' || n.tagName.toLowerCase() === 'svg') return ''
  if (n.tagName === 'IMG') return ` ${n.getAttribute('alt') ?? ''} `
  return ` ${[...n.childNodes].map(wordsOf).join('')} `
}

/** "Next Next" (a label drawn twice) is "Next" */
function once(t: string) {
  const w = t.split(' ')
  const h = w.length / 2
  return w.length > 1 && Number.isInteger(h) && w.slice(0, h).join(' ') === w.slice(h).join(' ') ? w.slice(0, h).join(' ') : t
}

/**
 * What a link or button is called in reports. Its own `data-track` wins; then the name it was given for screen readers
 * ("Skip: go past the six layers", "Open Clumping in a larger view"); then its words, with the logo link reading
 * "RTARIUM by HEMISPHERE ONE" and no label counted twice.
 */
function labelOf(el: Element) {
  return clean(el.getAttribute('data-track')) || clean(el.getAttribute('aria-label')) || once(clean(wordsOf(el), 200)).slice(0, 80) || clean((el as HTMLElement).title)
}

/** the page's own sections: the outermost <section>s in <main>, and the footer */
function pageSections() {
  const main = document.querySelector('main')
  const list: Element[] = main ? [...main.querySelectorAll('section')].filter((s) => !s.parentElement?.closest('main section') && !s.matches('[role="tabpanel"], .wp-sheet__block')) : []
  const footer = document.querySelector('footer.footer')
  if (footer) list.push(footer)
  return list
}

/** where on the page a click happened: the header, the footer, or the section it is in */
function whereOf(el: Element) {
  // a dialog sits over the page, outside its sections (and its own heading is a <header>): it is named by its title
  const dlg = el.closest('dialog')
  if (dlg) return { click_location: 'dialog', section_name: clean(dlg.querySelector('h1, h2, h3')?.textContent) || clean(dlg.getAttribute('aria-label')) || 'Dialog' }
  if (el.closest('footer')) return { click_location: 'footer', section_name: 'Footer' }
  if (el.closest('header, .nav')) return { click_location: 'header', section_name: 'Header' }
  const all = pageSections()
  const s = el.closest('main section')
  const top = s && all.find((x) => x.contains(s))
  return { click_location: 'page', section_name: top ? sectionName(top, all.indexOf(top)) : '' }
}

/** a section's stable ID for reports: its own `id`, else its name in lower case with dashes */
export const sectionIdOf = (el: Element, name: string) =>
  el.id || name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'section'

/** sections about the material's data: reading one for 15 s counts as technical interest for the ad platforms */
const TECHNICAL = /technical|specification|data sheet|datasheet|properties|performance|tested|testing|load|strength|thickness/i
/** active seconds in one section on one page that make it "engaged" for the ad platforms */
const SECTION_ENGAGED = 15

/**
 * Time on each section, in active seconds (src/lib/engagement.ts: the tab in front and the visitor doing something in
 * the last 30 s). The section that holds the middle of the screen is the one being read; only one at a time, so
 * sections never overlap. When another takes its place (or the page changes, or the tab is hidden), one
 * `section_view` goes out with the active seconds it was read and which visit to that section on this page it was
 * (`section_visit`: 2 and up are revisits); under a second is a pass, not a read, and is not sent. A section's
 * running total on this page reaching 15 s tells the ad platforms once (SectionEngaged).
 */
export function startSectionTimer(path: string) {
  if (!granted() || typeof IntersectionObserver === 'undefined') return () => {}
  const names = new Map<Element, string>()
  const visits = new Map<Element, number>()
  const totals = new Map<Element, number>()
  let current: Element | null = null
  let seconds = 0

  const flush = () => {
    if (current && seconds >= 1) {
      const name = names.get(current) ?? ''
      track('section_view', {
        section_name: name,
        section_id: sectionIdOf(current, name),
        section_visit: visits.get(current) ?? 1,
        page_path: withSlash(path),
        content_group: sectionOf(path),
        section_seconds: seconds,
      })
    }
    seconds = 0
  }
  const enter = (el: Element | null) => {
    if (el === current) return
    flush()
    current = el
    if (el) visits.set(el, (visits.get(el) ?? 0) + 1)
  }
  const stopTick = onActiveSecond(() => {
    if (!current) return
    seconds += 1
    const total = (totals.get(current) ?? 0) + 1
    totals.set(current, total)
    if (total === SECTION_ENGAGED) {
      const name = names.get(current) ?? ''
      marketingSectionEngaged(name, TECHNICAL.test(name))
    }
  })

  // a line across the middle of the screen: a section is "in" while it crosses it
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) enter(e.target)
        else if (e.target === current) enter(null)
      }
    },
    { rootMargin: '-50% 0px -50% 0px', threshold: 0 },
  )
  const scan = () =>
    pageSections().forEach((el, i) => {
      if (names.has(el)) return
      names.set(el, sectionName(el, i))
      io.observe(el)
    })

  // (a hidden tab adds no seconds; what was read so far goes out as it hides, so a closed tab loses nothing)
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flush()
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', flush)
  // the page's sections are there at once; a page loaded in its own chunk brings them a moment later
  scan()
  const later = window.setTimeout(scan, 3000)

  return () => {
    window.clearTimeout(later)
    flush()
    stopTick()
    io.disconnect()
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', flush)
  }
}

/**
 * How far down a page was scrolled: one `scroll` event per threshold (25, 50, 75, 90 %) per page opened, with
 * `percent_scrolled` as Google's own scroll event has it. (Google's automatic "Scrolls", which sends only 90 % and only on
 * the first page of a visit, is switched off in the data stream so 90 % is not counted twice.)
 */
const SCROLL_STEPS = [25, 50, 75, 90]
export function startScrollDepth(path: string) {
  if (!granted()) return () => {}
  const done = new Set<number>()
  let frame = 0
  const measure = () => {
    frame = 0
    const doc = document.documentElement
    const height = Math.max(doc.scrollHeight, document.body?.scrollHeight ?? 0)
    if (height <= window.innerHeight) return
    const pct = ((window.scrollY + window.innerHeight) / height) * 100
    for (const step of SCROLL_STEPS)
      if (pct >= step && !done.has(step)) {
        done.add(step)
        track('scroll', { percent_scrolled: step, page_path: withSlash(path), content_group: sectionOf(path) })
      }
  }
  const onScroll = () => {
    if (!frame) frame = window.requestAnimationFrame(measure)
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  return () => {
    window.removeEventListener('scroll', onScroll)
    if (frame) window.cancelAnimationFrame(frame)
  }
}

/** active engagement this visit crossing 30, 90 and 180 s: one `engagement_milestone` each, once a visit */
const MILESTONES = [30, 90, 180]
function startMilestones() {
  onActiveSecond((total) => {
    if (!granted() || !MILESTONES.includes(total)) return
    track('engagement_milestone', { engagement_threshold: total, page_path: window.location.pathname })
    marketingEngaged(total)
  })
}

/** a link's address as reports read it: a path on this site, the whole address elsewhere */
function linkOf(a: HTMLAnchorElement) {
  try {
    const u = new URL(a.href, window.location.href)
    return u.origin === window.location.origin ? u.pathname + u.hash : u.origin + u.pathname
  } catch {
    return ''
  }
}

/** a link that reaches the team directly: email, phone or WhatsApp */
function contactOf(a: HTMLAnchorElement): ContactMethod | undefined {
  if (a.href.startsWith('mailto:')) return 'email'
  if (a.href.startsWith('tel:')) return 'phone'
  try {
    const host = new URL(a.href).hostname
    if (host === 'wa.me' || host === 'api.whatsapp.com' || host === 'whatsapp.com' || host.endsWith('.whatsapp.com')) return 'whatsapp'
  } catch {}
  return undefined
}

/**
 * Every click on a link or button: what it said, where it led, and where it was (header, footer, or which section).
 * Email links are `click_email`; the analytics notice's own buttons are not counted. An email, phone or WhatsApp link
 * is also a contact for the ad platforms.
 */
function onClick(e: MouseEvent) {
  const el = (e.target as Element | null)?.closest?.('a, button') as HTMLAnchorElement | HTMLButtonElement | null
  if (!el || el.closest('.consent')) return
  const where = whereOf(el)
  const contact = el instanceof HTMLAnchorElement ? contactOf(el) : undefined
  if (contact) marketingContact(contact, where.click_location)
  // a file (the data sheet): a download for the ad platforms (Google counts it as file_download itself)
  if (el instanceof HTMLAnchorElement && (el.hasAttribute('download') || /\.pdf($|[?#])/i.test(el.href)))
    marketingDownload(linkOf(el).split('/').pop() || 'file', where.click_location)
  if (el instanceof HTMLAnchorElement && el.href.startsWith('mailto:')) {
    track('click_email', { page_path: window.location.pathname, link_location: where.click_location })
    return
  }
  const text = labelOf(el) || '(no label)'
  track('button_click', {
    button_text: text,
    ...(el instanceof HTMLAnchorElement ? { link_url: linkOf(el), ...(el.hasAttribute('download') ? { download: true } : {}) } : {}),
    page_path: window.location.pathname,
    ...where,
  })
}

/** called once, when the site starts: a visitor who already accepted is measured from the first page */
export function startAnalytics() {
  document.addEventListener('click', onClick, { capture: true })
  startErrorReport()
  startMilestones()
  let was = getConsent().choice
  if (was === 'granted') load()
  else if (was === 'denied') w[`ga-disable-${GA_ID}`] = true
  // the answer changed (the notice, "Cookie settings", the privacy page)
  subscribeConsent(() => {
    const now = getConsent().choice
    if (now === was) return
    was = now
    if (now === 'granted') enable()
    else if (now === 'denied') disable()
  })
}
