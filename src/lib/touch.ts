import { cleanTouch, type Touch, type Touches } from '../content/touch'
import { arrivalLabels } from './arrival'
import { getConsent, subscribeConsent } from './consent'

/**
 * Where a visitor came from, for the enquiry form to send with an enquiry (src/content/touch.ts).
 *
 * - This visit's touch is how it arrived (src/lib/arrival.ts): the link's campaign tags and ad details, or the other
 *   site that sent the visitor, the page landed on and the day. It is held as the arrival is: in memory only until the
 *   visitor accepts (a reload before then loses it), in the tab's history entries after. It leaves the browser only
 *   inside an enquiry the visitor sends, whether or not they accepted cookies.
 * - Only if the visitor accepted are touches kept between visits (localStorage): the first one known and the latest,
 *   each for 90 days from the visit it records. Declining or withdrawing removes them.
 * - A direct visit (no tags, no other site) changes nothing, so a later direct return keeps the campaign that brought
 *   the visitor first.
 */

const FIRST = 'rtarium:touch:first'
const LATEST = 'rtarium:touch:latest'
/** how long a kept touch counts: one older than this is replaced, or no longer sent */
const KEEP_DAYS = 90

function get(key: string): Touch | undefined {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? cleanTouch(JSON.parse(raw)) : undefined
  } catch {
    return undefined
  }
}

function put(key: string, t: Touch) {
  try {
    window.localStorage.setItem(key, JSON.stringify(t))
  } catch {}
}

function drop(key: string) {
  try {
    window.localStorage.removeItem(key)
  } catch {}
}

/** this visit's touch, or nothing for a direct visit */
function visitTouch(): Touch | undefined {
  const a = arrivalLabels()
  if (!a) return undefined
  const c = a.campaign
  const tagged = c.utm_source
    ? {
        source: c.utm_source,
        medium: c.utm_medium,
        campaign: c.utm_campaign,
        content: c.utm_content,
        term: c.utm_term,
        campaign_id: c.utm_id,
      }
    : a.from
      ? { source: a.from, medium: 'referral' }
      : undefined
  if (!tagged) return undefined
  return cleanTouch({ ...tagged, ...a.ad, page: a.page, day: a.day })
}

const older = (t: Touch, days: number) => Date.now() - Date.parse(t.day) > days * 86_400_000

/** keep this visit's touch between visits: only once the visitor accepted */
function keep() {
  const now = visitTouch()
  if (!now) return
  const first = get(FIRST)
  if (!first || older(first, KEEP_DAYS)) put(FIRST, now)
  put(LATEST, now)
}

function forget() {
  drop(FIRST)
  drop(LATEST)
}

export function startTouch() {
  const apply = () => {
    const c = getConsent().choice
    if (c === 'granted') keep()
    else if (c === 'denied') forget()
  }
  apply()
  subscribeConsent(apply)
}

/** what the enquiry form sends */
export function touches(): Touches {
  const granted = getConsent().choice === 'granted'
  const kept = (key: string) => {
    const t = granted ? get(key) : undefined
    return t && !older(t, KEEP_DAYS) ? t : undefined
  }
  const latest = visitTouch() ?? kept(LATEST)
  const first = kept(FIRST)
  const out: Touches = {}
  if (first) out.first = first
  if (latest) out.latest = latest
  return out
}
