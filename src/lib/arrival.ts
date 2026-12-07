/**
 * How this visit arrived: the campaign tags and ad click IDs in the address the site was first opened at.
 *
 * - Read once, when this module is first loaded (before the app renders), and held in memory only: never stored, never
 *   sent, until the visitor accepts. The router keeps only the path when it moves to another page, so without this a
 *   visitor who accepted after moving on would be counted as direct, and Meta would lose its ad click.
 * - The one place the arrival's address is read, for Google Analytics (src/lib/analytics.ts) and the ad platforms
 *   (src/lib/meta.ts). A new platform's click ID (gclid for Google Ads, li_fat_id for LinkedIn) is added to CLICK_IDS.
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
const clean = (v: string | null) => (v ?? '').normalize('NFC').replace(HIDDEN, '').trim().slice(0, MAX)

type Picked<K extends string> = Partial<Record<K, string>>

function pick<K extends string>(q: URLSearchParams, keys: readonly K[]): Picked<K> {
  const out: Picked<K> = {}
  for (const k of keys) {
    const v = clean(q.get(k))
    if (v) out[k] = v
  }
  return out
}

/** the campaign tags in an address's query (the page being shown, or the arrival's) */
export const campaignTagsOf = (search: string) => pick(new URLSearchParams(search), CAMPAIGN_TAGS)

const query = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams()

/** what the visit arrived with; empty for a direct visit */
export const arrival = {
  /** when the site was opened (ms), for a click cookie's creation time */
  at: Date.now(),
  campaign: pick(query, CAMPAIGN_TAGS),
  ad: pick(query, AD_DETAILS),
  clicks: pick(query, CLICK_IDS),
}
