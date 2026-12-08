/**
 * Where a visitor came from: the campaign tags of the link they arrived by (utm_*), or the site that sent them, the page
 * they landed on and the day. The enquiry form sends two of these with an enquiry, and the Worker keeps them on its
 * record, so each enquiry can be traced to the campaign, flight, asset and audience behind it.
 *
 * - latest: the last tagged link or referring site seen (this visit's, or an earlier one's if analytics was accepted)
 * - first: the first one known, kept in the browser only if the visitor accepted analytics (src/lib/touch.ts)
 *
 * The same cleaning runs in the browser and in the Worker. Nothing personal is in a touch.
 */

export interface Touch {
  /** utm_source, or the referring site's host (e.g. linkedin.com) */
  source: string
  medium?: string
  campaign?: string
  /** our rule: flight-asset-market, e.g. f5-a10-gcc */
  content?: string
  /** our rule: the audience, e.g. manufacturer */
  term?: string
  /** utm_id: the ad platform's campaign ID */
  campaign_id?: string
  /** a Meta ad's and ad set's IDs and where it was shown (ad_id, adset_id, placement in the link) */
  ad_id?: string
  adset_id?: string
  placement?: string
  /** the path landed on */
  page: string
  /** the day, YYYY-MM-DD */
  day: string
}

export interface Touches {
  first?: Touch
  latest?: Touch
}

const TAG_MAX = 100
const PAGE_MAX = 200
const DAY = /^\d{4}-\d{2}-\d{2}$/
/** control characters and characters that change how text reads without showing */
const HIDDEN = /[\u0000-\u001F\u007F-\u009F​‪-‮⁦-⁩﻿]/g

function tag(v: unknown, max = TAG_MAX): string | undefined {
  if (typeof v !== 'string') return undefined
  const s = v.normalize('NFC').replace(HIDDEN, '').replace(/\s+/g, ' ').trim().slice(0, max)
  return s || undefined
}

/** one touch as kept, or nothing when it is not one */
export function cleanTouch(raw: unknown): Touch | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  const source = tag(r.source)?.toLowerCase()
  const page = tag(r.page, PAGE_MAX)
  const day = typeof r.day === 'string' && DAY.test(r.day) ? r.day : undefined
  if (!source || !page || !page.startsWith('/') || !day) return undefined
  const t: Touch = { source, page, day }
  for (const k of ['medium', 'campaign', 'content', 'term', 'campaign_id', 'ad_id', 'adset_id', 'placement'] as const) {
    const v = tag(r[k])?.toLowerCase()
    if (v) t[k] = v
  }
  return t
}

export function cleanTouches(raw: unknown): Touches {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const r = raw as Record<string, unknown>
  const out: Touches = {}
  const first = cleanTouch(r.first)
  const latest = cleanTouch(r.latest)
  if (first) out.first = first
  if (latest) out.latest = latest
  return out
}

/** one line for people: "linkedin · paid_social · c3-partner · f7-a10-gcc · manufacturer · landed on /wall-panels · 2026-12-09" */
export function describeTouch(t: Touch): string {
  return [
    t.source,
    t.medium,
    t.campaign,
    t.content,
    t.term,
    t.placement && `placement ${t.placement}`,
    t.ad_id && `ad ${t.ad_id}`,
    `landed on ${t.page}`,
    t.day,
  ]
    .filter(Boolean)
    .join(' · ')
}
