import { consentGranted, subscribeConsent } from './consent'

/**
 * How this visit arrived: the campaign tags and ad details in the address the site was first opened at, the site that
 * sent the visitor (a referring site's name only), the page landed on and the day; and an ad's click ID.
 *
 * - Read once, when this module is first loaded (before the app renders). The router keeps only the path when it moves
 *   to another page, so without this a visitor who accepted after moving on would be counted as direct, Meta would
 *   lose its ad click, and an enquiry would not know where it came from.
 * - The one place the arrival's address is read, for Google Analytics (src/lib/analytics.ts), the ad platforms
 *   (src/lib/meta.ts) and the enquiry's source (src/lib/touch.ts). A new platform's click ID (gclid for Google Ads,
 *   li_fat_id for LinkedIn) is added to CLICK_IDS.
 *
 * Where it is held (the owner's rule: nothing about the arrival is written anywhere on the device before Accept):
 * - Until the visitor accepts, everything here is held in memory only, in the open page. Moving between pages keeps it;
 *   a reload, or leaving the site, loses it (the page they landed on still has the tags in its own address). Nothing
 *   is sent before an answer, except inside an enquiry the visitor sends (src/lib/touch.ts).
 * - Once the visitor accepts, the labels (campaign tags, ad details, referring site, landing page, day) are written to
 *   the tab's own history entries (`history.state`, see `carried`): the current one at once, and each page the router
 *   opens after, so a later reload still knows them. They go when the tab is closed. Declining or withdrawing removes
 *   them from the current entry, and none is read back without acceptance.
 * - The ad's click ID (`fbclid`) is never written to history: after acceptance it goes into Meta's own click cookie
 *   (src/lib/meta.ts).
 *
 * Meta's dynamic URL parameters, as the ads use them:
 *   utm_source={{site_source_name}}  utm_medium=paid_social  utm_campaign={{campaign.name}}  utm_term={{adset.name}}
 *   utm_content={{ad.name}}  utm_id={{campaign.id}}  ad_id={{ad.id}}  adset_id={{adset.id}}  placement={{placement}}
 * Google Analytics reads every utm_* below by itself (source, medium, campaign, campaign ID, term, content, ...). It
 * has no field for an ad's or ad set's ID or its placement: those three go with each event as parameters (AD_DETAILS),
 * registered in the property as event-scoped custom dimensions.
 */

/** the campaign tags Google Analytics reads from a page's address by itself */
export const CAMPAIGN_TAGS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_id',
  'utm_term',
  'utm_content',
  'utm_source_platform',
  'utm_creative_format',
  'utm_marketing_tactic',
] as const
/** ad details it has no field for: sent as event parameters of the same names */
export const AD_DETAILS = ['ad_id', 'adset_id', 'placement'] as const
/** the ad platforms' click IDs, for their own scripts */
export const CLICK_IDS = ['fbclid'] as const

const MAX = 100
/** control characters and characters that change how text reads without showing */
const HIDDEN = /[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩﻿]/g
const clean = (v: unknown) => (typeof v === 'string' ? v : '').normalize('NFC').replace(HIDDEN, '').trim().slice(0, MAX)

type Picked<K extends string> = Partial<Record<K, string>>

function pick<K extends string>(get: (k: K) => unknown, keys: readonly K[]): Picked<K> {
  const out: Picked<K> = {}
  for (const k of keys) {
    const v = clean(get(k))
    if (v) out[k] = v
  }
  return out
}
const fromQuery = <K extends string>(q: URLSearchParams, keys: readonly K[]) => pick((k) => q.get(k), keys)

/** the campaign tags in an address's query (the page being shown, or the arrival's) */
export const campaignTagsOf = (search: string) => fromQuery(new URLSearchParams(search), CAMPAIGN_TAGS)

/** the labels of an arrival, as kept in the tab's history entries */
export interface Labels {
  campaign: Picked<(typeof CAMPAIGN_TAGS)[number]>
  ad: Picked<(typeof AD_DETAILS)[number]>
  /** the referring site's name (`linkedin.com`), when it was another site; never its full address */
  from?: string
  /** the path landed on */
  page: string
  /** the day, YYYY-MM-DD */
  day: string
  /** when the site was opened (ms), for a click cookie's creation time */
  at: number
  /** Google Analytics has had this arrival's campaign (set only after the visitor accepted) */
  reported?: boolean
}

const STATE_KEY = 'rtarium:arrival'
const OWN_HOSTS = ['rtarium.com', 'www.rtarium.com']
const DAY = /^\d{4}-\d{2}-\d{2}$/

const hasAny = (o: object) => Object.keys(o).length > 0

/** labels read back from a history entry, cleaned again (the entry could have been written by anything on the page) */
function fromState(raw: unknown): Labels | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = (raw as Record<string, unknown>)[STATE_KEY]
  if (!r || typeof r !== 'object') return undefined
  const o = r as Record<string, unknown>
  const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})
  const campaign = pick((k) => obj(o.campaign)[k], CAMPAIGN_TAGS)
  const ad = pick((k) => obj(o.ad)[k], AD_DETAILS)
  const from = clean(o.from).toLowerCase() || undefined
  const page = clean(o.page)
  const day = typeof o.day === 'string' && DAY.test(o.day) ? o.day : ''
  const at = typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : 0
  if (!page.startsWith('/') || !day || !at || (!hasAny(campaign) && !hasAny(ad) && !from)) return undefined
  return { campaign, ad, ...(from ? { from } : {}), page, day, at, ...(o.reported === true ? { reported: true } : {}) }
}

/** the site that sent this page load, when it is another site (its name only) */
function referringSite(): string | undefined {
  try {
    const host = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ''
    if (!host || host === window.location.hostname.toLowerCase() || OWN_HOSTS.includes(host)) return undefined
    return clean(host.replace(/^www\./, '')) || undefined
  } catch {
    return undefined
  }
}

function read(): { labels?: Labels; clicks: Picked<(typeof CLICK_IDS)[number]> } {
  if (typeof window === 'undefined') return { clicks: {} }
  const q = new URLSearchParams(window.location.search)
  const clicks = fromQuery(q, CLICK_IDS)
  const campaign = fromQuery(q, CAMPAIGN_TAGS)
  const ad = fromQuery(q, AD_DETAILS)
  // a tagged address is a new arrival, whatever came before it in the tab
  if (hasAny(campaign) || hasAny(ad)) {
    const now = new Date()
    return { labels: { campaign, ad, ...(referringSite() ? { from: referringSite() } : {}), page: window.location.pathname, day: now.toISOString().slice(0, 10), at: now.getTime() }, clicks }
  }
  // a page this tab opened earlier, reloaded (or returned to) after the visitor accepted: its entry holds the arrival
  const kept = consentGranted() ? fromState(window.history.state) : undefined
  if (kept) return { labels: kept, clicks }
  const from = referringSite()
  if (from) {
    const now = new Date()
    return { labels: { campaign: {}, ad: {}, from, page: window.location.pathname, day: now.toISOString().slice(0, 10), at: now.getTime() }, clicks }
  }
  return { clicks }
}

const first = read()
let labels = first.labels

/** what the visit arrived with; empty for a direct visit */
export const arrival = {
  /** when the site was opened (ms), for a click cookie's creation time */
  at: labels?.at ?? Date.now(),
  campaign: labels?.campaign ?? {},
  ad: labels?.ad ?? {},
  /** held in memory only, never carried or stored before the visitor accepts */
  clicks: first.clicks,
}

/** the arrival's labels (for the enquiry's source), or nothing for a direct visit */
export const arrivalLabels = (): Readonly<Labels> | undefined => labels

/**
 * The history entry for a page the router opens (`history.pushState`) or a hash it moves to (`replaceState`): the
 * labels, so a reload of that page still knows how the visit arrived. Only once the visitor has accepted; nothing
 * before an answer, after a refusal, or for a direct visit.
 */
export function carried(): Record<string, unknown> | null {
  return labels && consentGranted() ? { [STATE_KEY]: labels } : null
}

/** the current history entry, with the labels (accepted) or without them (declined, withdrawn, no answer) */
function syncEntry() {
  try {
    const { [STATE_KEY]: _old, ...rest } = (window.history.state ?? {}) as Record<string, unknown>
    void _old
    const next = { ...rest, ...carried() }
    window.history.replaceState(Object.keys(next).length ? next : null, '')
  } catch {}
}
if (typeof window !== 'undefined') {
  if (consentGranted()) syncEntry()
  subscribeConsent(syncEntry)
}

/** Google Analytics has had the arrival's campaign: a reload of a later page does not report it again */
export function markReported() {
  if (!labels || labels.reported) return
  labels = { ...labels, reported: true }
  syncEntry()
}
export const wasReported = () => labels?.reported === true
