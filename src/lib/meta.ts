import { arrival } from './arrival'
import { clearCookie } from './consent'
import { LIVE } from './live'
import type { MarketingEvent, Platform } from './marketing'

/**
 * The Meta Pixel (dataset "RTARIUM - rtarium.com", owned by the Rtarium business portfolio with the Page, Instagram
 * account and ad account), one of the ad platforms behind src/lib/marketing.ts. It is Meta's own base code,
 * loaded only once the visitor accepts, with these differences:
 *
 * - Its own PageView on loading is left out: the site sends one per page opened (marketing.ts), and Meta's watch on
 *   the address (`disablePushState`) is off, or every move to another page would count twice. Meta's own rule of one
 *   PageView a page load is off too (`allowDuplicatePageViews`), or only the first page opened would be counted.
 * - Its `<noscript>` image is left out: it would report a visit before, and without, any answer.
 * - Automatic configuration is off (`autoConfig`, "manual only"): Meta does not read the page's buttons, their words
 *   or its metadata, and sends only the events listed in `send`. Automatic advanced matching must also stay off in
 *   Events Manager (the dataset's Settings), with "Automatic events" and "Automatically include more detailed page and
 *   product info"; nothing here ever passes an email or phone, hashed or not.
 * - Withdrawing consent tells Meta to stop (`consent`, `revoke`) and removes its cookies, `_fbp` and `_fbc`, and the two
 *   entries its script keeps in localStorage (`lastExternalReferrer`, `lastExternalReferrerTime`, `multiFbc`).
 * - Off the real site (localhost, a preview address) Meta's script is not loaded; every call is logged as `[meta]`.
 */

/** dataset "RTARIUM - rtarium.com" in the Rtarium business portfolio (2832122947188979), connected to the RTarium ad
 *  account. (An earlier dataset, 1912788123047159, sits in the Hemisphere.One portfolio and is not used.) */
export const META_PIXEL_ID = '2267930890803190'
const SRC = 'https://connect.facebook.net/en_US/fbevents.js'

type Fbq = {
  (...args: unknown[]): void
  callMethod?: (...args: unknown[]) => void
  queue: unknown[]
  push: Fbq
  loaded: boolean
  version: string
  disablePushState?: boolean
  allowDuplicatePageViews?: boolean
}
const w = window as unknown as { fbq?: Fbq; _fbq?: Fbq }

/** Meta's base code: a queue that its script, once it arrives, plays back */
function base(): Fbq {
  if (w.fbq) return w.fbq
  const n: Fbq = function () {
    // (Meta's script reads each call as it was made, its `arguments`)
    // eslint-disable-next-line prefer-rest-params
    const args = arguments as unknown as unknown[]
    if (n.callMethod) n.callMethod.apply(n, args)
    else n.queue.push(args)
  } as unknown as Fbq
  w.fbq = n
  if (!w._fbq) w._fbq = n
  n.push = n
  n.loaded = true
  n.version = '2.0'
  n.queue = []
  const s = document.createElement('script')
  s.async = true
  s.src = SRC
  document.head.appendChild(s)
  return n
}

function call(...args: unknown[]) {
  if (!LIVE) {
    console.debug('[meta]', ...args)
    return
  }
  w.fbq?.(...args)
}

/* ---- the ad click ID ---------------------------------------------------------------------------------------------
 * A visitor arriving from a Meta ad carries `fbclid` in the address. Meta's script reads it from the address only, and
 * the site drops the query on its first move to another page, so a visitor who accepts after moving on would lose
 * it. It is held in memory from arrival (src/lib/arrival.ts; never stored or sent before an answer), and only after
 * acceptance written to Meta's own click cookie, `_fbc`, in Meta's format (fb.<domain index>.<time>.<fbclid>; 1 for
 * rtarium.com). */

const FBC_DAYS = 90
/** what Meta's script itself keeps in this site's localStorage once it runs (removed again on withdrawal) */
const META_STORAGE = ['lastExternalReferrer', 'lastExternalReferrerTime', 'multiFbc']
const fbclid = arrival.clicks.fbclid && /^[\w-]{1,500}$/.test(arrival.clicks.fbclid) ? arrival.clicks.fbclid : undefined
const click = fbclid ? { id: fbclid, at: arrival.at } : undefined

function keepClick() {
  if (!click) return
  // still in the address: Meta's script sets the cookie itself
  if (new URLSearchParams(window.location.search).get('fbclid')) return
  if (/(?:^|;\s*)_fbc=/.test(document.cookie)) return
  const value = `fb.1.${click.at}.${click.id}`
  document.cookie = `_fbc=${value}; Max-Age=${FBC_DAYS * 86_400}; path=/; SameSite=Lax${LIVE ? '; domain=.rtarium.com; Secure' : ''}`
  if (!LIVE) console.debug('[meta]', 'cookie _fbc', value)
}

/* ---- the platform ------------------------------------------------------------------------------------------------ */

let started = false
/** Meta's names for the engagement thresholds (src/lib/engagement.ts) */
const ENGAGED: Record<number, string> = { 30: 'EngagedVisit', 90: 'DeepEngagement', 180: 'HighEngagement' }
const eventId = (id: string) => ({ eventID: id })

export const meta: Platform = {
  name: 'Meta',

  start() {
    if (!started) {
      started = true
      if (LIVE) {
        const f = base()
        f.disablePushState = true
        // (Meta's script otherwise keeps one PageView a page load and drops the rest: every later page opened in the
        // site would go unreported. marketing.ts sends one per page opened, never two)
        f.allowDuplicatePageViews = true
      } else console.debug('[meta]', 'load', SRC, '(not on this host)', 'disablePushState = true', 'allowDuplicatePageViews = true')
      keepClick()
      call('consent', 'grant')
      call('set', 'autoConfig', false, META_PIXEL_ID)
      call('init', META_PIXEL_ID)
      return
    }
    // accepted again after withdrawing, on the same page load
    keepClick()
    call('consent', 'grant')
  },

  stop() {
    if (started) call('consent', 'revoke')
    clearCookie('_fbp')
    clearCookie('_fbc')
    // (Meta's script also keeps the last outside site that sent the visitor, and copies of its click cookie, in this
    // site's localStorage; it can write them a moment after it is told to stop, so they are swept again)
    const sweep = () => {
      for (const k of META_STORAGE)
        try {
          window.localStorage.removeItem(k)
        } catch {}
    }
    sweep()
    window.setTimeout(sweep, 1500)
  },

  send(e: MarketingEvent, id: string) {
    switch (e.kind) {
      case 'page':
        return call('track', 'PageView', {}, eventId(id))
      case 'application':
        return call('track', 'ViewContent', { content_name: e.name, content_category: e.area }, eventId(id))
      case 'contact':
        return call(
          'track',
          'Contact',
          { contact_method: e.method, link_location: e.location, ...(e.area ? { content_category: e.area } : {}) },
          eventId(id),
        )
      case 'enquiry_start':
        return call('trackCustom', 'EnquiryStart', e.area ? { content_category: e.area } : {}, eventId(id))
      case 'lead':
        return call('track', 'Lead', e.interest ? { content_category: e.interest } : {}, eventId(id))
      case 'engaged':
        return call('trackCustom', ENGAGED[e.seconds] ?? 'EngagedVisit', { engaged_seconds: e.seconds }, eventId(id))
      case 'section_engaged':
        return call('trackCustom', 'SectionEngaged', { section_name: e.section, ...(e.area ? { content_category: e.area } : {}) }, eventId(id))
      case 'multi_page':
        return call('trackCustom', 'MultiPageVisit', { pages: e.pages }, eventId(id))
      case 'technical_interest':
        return call('trackCustom', 'TechnicalInterest', { via: e.via, ...(e.area ? { content_category: e.area } : {}) }, eventId(id))
      case 'high_intent':
        return call('trackCustom', 'HighIntent', { via: e.via, ...(e.area ? { content_category: e.area } : {}) }, eventId(id))
      case 'download':
        return call('trackCustom', 'Download', { content_name: e.name, link_location: e.location, ...(e.area ? { content_category: e.area } : {}) }, eventId(id))
    }
  },
}
