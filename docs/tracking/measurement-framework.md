# RTARIUM website: measurement framework

Boaive tracking standard, as built in this repository. Written 14 Dec 2026 from the code on branch `meta-pixel-release`.
Where this document and the code disagree, the code wins: update this file in the same commit as the change.

| Account | ID |
|---|---|
| GA4 property "RTARIUM website" | account 416416784, property 564456765, stream `G-RXZTHDP3YP` |
| Meta dataset "RTARIUM - rtarium.com" (Rtarium portfolio 2832122947188979) | `2267930890803190` |
| LinkedIn Insight Tag | Partner ID `11512657` (ad account 560954386) |
| Live hosts (the only hosts that send anything) | `rtarium.com`, `www.rtarium.com` (`src/lib/live.ts`) |

---

## 1. Purpose and principles

| Principle | How the code does it |
|---|---|
| One capture point | Every click is read by one capture-phase listener (`onClick`, `src/lib/analytics.ts`). Pages, sections, scroll and steps are started in one place (`PageViews`, `src/App.tsx`). No component sends to a platform directly. |
| Dispatch per platform | The site states what happened as a `MarketingEvent` (`src/lib/marketing.ts`). Each platform (`meta`, `linkedin`) translates it. A new platform is one more entry in `PLATFORMS`; no trigger changes. |
| Consent first | One answer covers GA4, Meta and LinkedIn (`src/lib/consent.ts`). No script loads, no cookie is set and nothing is sent before Accept. |
| No personal data | No form content, name, email, phone or company is ever sent, hashed or not. Only what happened, where, the page's application area, and (for a lead) the interest chosen from the form's fixed list. Meta automatic configuration and advanced matching are off. |
| Once-only semantics | Each signal has a stated scope (per page opened, per visit, per enquiry reference). Marketing keys are held in memory per load and, for visit-scoped signals, in `sessionStorage` (section 10). |
| Test safety | Off the live hosts every call is logged to the console as `[analytics]`, `[meta]`, `[linkedin]`; no third-party script loads. |

---

## 2. Architecture

| Module | Role |
|---|---|
| `src/lib/arrival.ts` | Reads the landing address once, at module load (before the router drops the query): UTM tags, ad details, referring site name, landing path, day, `fbclid`. Memory only until Accept; then copied into `history.state`. |
| `src/lib/consent.ts` | The one answer (`granted` / `denied` / none), versioned (`CONSENT_VERSION = 2`). Subscribers start and stop their tracking. |
| `src/lib/engagement.ts` | The active-time clock: one tick per active second, shared by sections, steps and milestones. |
| `src/lib/analytics.ts` | GA4: loads gtag after Accept, page views, all GA events, click capture, section timer, scroll depth, milestones, error report. Calls the marketing hub for the same triggers. |
| `src/lib/stepTimer.ts` | `step_view` for stepped chapters (Home's store-driven chapters, and step bars on other pages via `useStepView`). |
| `src/lib/marketing.ts` | Ad-platform hub: dedup, event IDs, visit-scoped signals, consent start/stop of each platform. |
| `src/lib/meta.ts` / `src/lib/linkedin.ts` | Platform adapters: base code, mapping, cookie cleanup. |
| `src/content/areas.ts` | Fixed names of the 3 application areas and 12 application pages (used by GA and Meta; renaming starts a new series). |
| `src/main.tsx` | Start order: `startEngagement()`, `startAnalytics()`, `startMarketing()`. |
| `scripts/write-headers.mjs` | CSP: only Google Analytics, Meta and LinkedIn hosts (plus Turnstile and Cloudflare's beacon) may load or receive. Google Ads hosts are not listed, so they are blocked. |

Data flow:

```
landing URL ──> arrival.ts (memory) ──┐
                                      │  Accept
consent.ts ───────────────────────────┼──> arrival labels -> history.state
     │                                │
     ├──> engagement.ts (active clock: 1 tick / active second)
     │          │
     │          ├──> analytics.ts: section_view, engagement_milestone ──┐
     │          └──> stepTimer.ts: step_view                            │
     │                                                                  │
     ├──> analytics.ts (gtag)  <── page_view / clicks / form / scroll ──┤──> GA4 (G-RXZTHDP3YP)
     │                                                                  │
     └──> marketing.ts (hub, dedup, event IDs) <── same triggers ───────┘
                 ├──> meta.ts     ──> Meta Pixel 2267930890803190
                 └──> linkedin.ts ──> Insight Tag 11512657 (conversions by ID)
```

Timing on each route (`PageViews`, `src/App.tsx`): page view at +700 ms (lets the page set its title), section timer, scroll depth and step timer at +900 ms. All restart on a route change or a change of answer.

---

## 3. Consent and storage

### 3.1 States

| Moment | What happens |
|---|---|
| Before an answer | Notice shown. No script, no cookie, no event. Arrival labels and `fbclid` held in page memory only; a reload or leaving loses them. Engagement clock not running. |
| Accept | `rtarium:consent` saved. Arrival labels written to the current history entry, and to every entry the router creates after. Engagement clock starts. GA: consent default (analytics granted, `ad_storage`, `ad_user_data`, `ad_personalization` denied), `send_page_view: false`, `allow_google_signals: false`, `allow_ad_personalization_signals: false`, gtag loaded. Meta: base code, `disablePushState`, `allowDuplicatePageViews`, `consent grant`, `autoConfig false`, `init`; `_fbc` written from the held `fbclid` if needed. LinkedIn: script loaded (counts its own page view). First `page_view` / `PageView` 700 ms later. |
| Decline | `rtarium:consent` saved as denied. `ga-disable-G-RXZTHDP3YP = true`. Meta and LinkedIn cookies cleared (none should exist). Arrival labels removed from the history entry. |
| Withdraw (after Accept, via "Cookie settings" in the footer or the privacy page) | GA disabled and `_ga`, `_ga_RXZTHDP3YP`, `_gcl_au` removed. Meta `consent revoke`, `_fbp` / `_fbc` removed, Meta's localStorage entries swept now and again after 1.5 s. LinkedIn cookies removed. `sessionStorage` keys `rtarium:active`, `rtarium:signals`, `rtarium:pages`, `rtarium:leads` removed. Arrival labels removed from history. If LinkedIn's script was running, the page reloads once (no off switch). |
| Re-accept on the same load | GA re-enabled (no second script). Meta `consent grant` again. Marketing page view is not re-sent for the same page; GA page view is. |
| Notice version change | An answer stored under another version (including version 1's bare word) counts as no answer; the notice asks again. |

Cookies are cleared on the host and on every parent domain (`clearCookie`).

### 3.2 Storage inventory

| Key / cookie | Where | Set by | When | Lifetime | Removed on withdraw |
|---|---|---|---|---|---|
| `rtarium:consent` `{v, choice, day}` | localStorage | site | any answer | until changed or browser data cleared | no (it records the withdrawal) |
| `rtarium:arrival` (labels: campaign, ad, from, page, day, at, reported) | `history.state` of the tab's entries | site | after Accept | until the tab closes | yes (current entry) |
| `rtarium:active` (active seconds this visit) | sessionStorage | site | after Accept, every 5 s | tab | yes |
| `rtarium:signals` (visit-scoped marketing keys, max 50) | sessionStorage | site | after Accept | tab | yes |
| `rtarium:pages` (distinct paths, max 50) | sessionStorage | site | after Accept | tab | yes |
| `rtarium:leads` (enquiry references, max 20) | sessionStorage | site | after Accept | tab | yes |
| `_ga`, `_ga_RXZTHDP3YP` | cookie | gtag | after Accept | up to 2 years (privacy notice) | yes |
| `_gcl_au` | cookie | (Google Ads; should never be set now) | n/a | n/a | yes, defensively |
| `_fbp` | cookie | Meta script | after Accept | 90 days (privacy notice) | yes |
| `_fbc` | cookie, `.rtarium.com`, Secure, Lax | Meta script, or site from held `fbclid` (`fb.1.<arrival ms>.<fbclid>`) | after Accept, ad arrivals | 90 days | yes |
| `lastExternalReferrer`, `lastExternalReferrerTime`, `multiFbc` | localStorage | Meta script | after Accept | Meta's | yes (swept twice) |
| `li_fat_id`, `li_giant`, `ln_or` | cookie | LinkedIn script | after Accept | LinkedIn's | yes (plus reload) |
| `rtarium:opened`, `rtarium:lite`, `rtarium:hints`, `rtarium:reload:<path>` | sessionStorage | site (not measurement) | always | tab | no; never sent |

---

## 4. Active-time methodology

| Item | Rule (source) |
|---|---|
| Active second | A 1 s interval tick counts only if `document.visibilityState === 'visible'` and the last input was under 30 s ago (`IDLE_MS = 30_000`, `engagement.ts`). |
| Inputs | `pointerdown`, `pointermove`, `keydown`, `wheel`, `touchstart`, `scroll` (capture, passive), plus `visibilitychange`. Opening or accepting counts as input. |
| Background | A hidden tab adds nothing. Section and step timers flush on `visibilitychange` to hidden and on `pagehide`. |
| Clock scope | Runs only while consent is granted. Visit total kept in `rtarium:active` (written every 5 s), so a reload continues it (it may lose up to 4 s). Reset on withdraw. |
| Section set | Outermost `<section>` elements inside `<main>` (excluding `[role="tabpanel"]` and `.wp-sheet__block`) plus `footer.footer`. Rescanned once after 3 s for lazily loaded pages. |
| Section name | First `h1`/`h2` text as written (not CSS-transformed), else `aria-label`, else `id`, else `Section n`; footer is `Footer`. |
| Section id | Element `id`, else the name slugified (max 60 chars). |
| Attribution | `IntersectionObserver` with `rootMargin: -50% 0px -50% 0px`: the section crossing the middle line of the screen is the current one. One section at a time; sections never overlap. |
| Revisits | `section_visit` = how many times this section became current on this page opening (1 = first, 2+ = revisit). |
| Flush | When the current section changes, the page changes, the tab hides, or `pagehide`. One `section_view` with the active seconds of that visit. Under 1 s is a pass and is not sent. |
| Section engaged | A section's running total on this page reaching 15 active s sends Meta `SectionEngaged` once per section per page; if the name matches the technical pattern (technical, specification, data sheet, properties, performance, tested, load, strength, thickness...) also `TechnicalInterest` once per visit. |
| Steps | Same clock, per step of multi-step chapters. Home: from the stage store (chapter + step at the middle of the screen); other pages: `useStepView` while the step bar's section crosses the middle line. Under 1 s not sent. |
| Scroll depth | `(scrollY + innerHeight) / scrollHeight`, measured per animation frame on scroll. One `scroll` per threshold 25/50/75/90 per page opening. Pages no taller than the window send nothing. |
| Milestones | Visit active total reaching 30, 90, 180 s: one `engagement_milestone` each, once per visit (tab), scoped to the whole visit, not the page. |

---

## 5. GA4 event dictionary

Every site-sent event also carries `ad_id`, `adset_id`, `placement` when the arrival had them, and is reported on the page's `page_location` (set on each page view, trailing slash, campaign tags only).

| Event | Trigger | Parameters | Dedup scope | Registered as |
|---|---|---|---|---|
| `page_view` | Route opened and consent granted, +700 ms. Sent by hand; gtag's own is off. | `page_location` (origin + path with trailing slash + UTM tags only; arrival's tags on the first view of the visit), `page_path`, `page_title`, `content_group` (`home`, `facade-cladding`, `advanced-flooring`, `wall-panels`, `contact`, `privacy`, `not-found`), `application_name`, `application_area` (application pages only) | Once per route change; again if consent is toggled back to granted on the same page; again on reload. Arrival tags once per visit. | `application_name`, `application_area`; Content group is built in |
| `section_view` | Section leaves the middle line, page change, tab hidden, pagehide; ≥1 active s | `section_name`, `section_id`, `section_visit`, `page_path`, `content_group`, `section_seconds` | One per section visit | dims `section_name`, `section_id`, `section_visit`; metric `section_seconds` |
| `step_view` | Step changes / chapter left / page change / hidden; ≥1 active s | `chapter_name`, `step_name`, `step_number`, `page_path`, `content_group`, `step_seconds` | One per step visit | dims `chapter_name`, `step_name`; metric `step_seconds` (`step_number` not registered) |
| `scroll` | Page scrolled past 25, 50, 75, 90 % | `percent_scrolled`, `page_path`, `content_group` | Once per threshold per page opening | `percent_scrolled` |
| `engagement_milestone` | Visit active total = 30, 90, 180 s | `engagement_threshold`, `page_path` (page it happened on) | Once per threshold per visit (tab) | `engagement_threshold` |
| `button_click` | Any click on `a` or `button` (not inside `.consent`, not `mailto:`) | `button_text` (`data-track`, else `aria-label`, else words, max 80), `link_url` (links: path+hash on site, origin+path off site), `download: true` (links with `download`), `page_path`, `click_location` (`header`, `footer`, `page`, `dialog`), `section_name` | Every click | `button_text`, `link_url`, `click_location`, `section_name` |
| `click_email` | Click on a `mailto:` link | `page_path`, `link_location` | Every click | `link_location` |
| `form_start` | First focus or input in the enquiry form | `page_path` | Once per form mount (again if the visitor leaves and returns) | none needed |
| `form_step` | Moving to another step (forward after validation, or back) | `step_number`, `step_name` (`About you`, `The project`, `Your message`), `page_path` | Every move | `step_name` |
| `form_error` | A step check fails (first wrong field only) | `field` (field key, never the value), `step_name`, `page_path` | Every failed check (submit re-checks every step) | `field`, `step_name` |
| `form_send_failed` | Send blocked or failed | `reason` (`verification`, `server`, `timeout`, `network`), `field` (server-reported field), `page_path` | Every failed attempt | `reason`, `field` |
| `generate_lead` (key event) | Server confirmed the enquiry (`ok` true) | `method: enquiry_form`, `interest` (Façade & Cladding / Advanced Flooring / Wall Panels / Something else) | Once per enquiry reference on the tab (a resent enquiry with the same reference is not counted again) | `interest` |
| `not_found` | Not-found page shown for 800 ms | `page_path` | Once per not-found page opening | none |
| `exception` | Uncaught script error (not "Script error.") | `description` (max 100 chars), `fatal: false`, `page_path` | Max 3 per page load | none |
| `stage_fallback` | 3D stage fails (`src/three/health.ts`): shader compile/link error, lost context, or blank canvas; stills shown | `reason` (`shader`, `context`, `blank`), `detail` (max 100), `page_path` | Once per page load; only if consent is already granted at that moment | `reason` |

GA automatic events still on (sent by gtag, not by site code):

| Event | Source | Note |
|---|---|---|
| `click` (outbound) | Enhanced measurement, outbound clicks | Also captured as `button_click` with off-site `link_url`. |
| `view_search_results` | Enhanced measurement, site search | The site has no search; expected to stay empty. |
| `video_start` / `video_progress` / `video_complete` | Enhanced measurement, video | YouTube embeds only; expected to stay empty. |
| `file_download` | Enhanced measurement, file downloads | The data sheet PDF. The same click is also a `button_click` (`download: true`). Use one, not both. |
| `user_engagement` | gtag | Google's engagement time; independent of the site's clock. |
| `session_start`, `first_visit` | gtag | Standard. |

Off in the stream: browser-history page views (would double `page_view`), Scrolls (would double 90 %), Form interactions (would double `form_start`). Google signals off.

---

## 6. Meta event mapping

All events go through `marketing.ts` with `{ eventID }`. Event ID pattern: `<kind>.<uuid>` (e.g. `page.…`, `view.…`, `contact.…`, `enquiry.…`, `section.…`, `download.…`, `engaged.…`, `multi_page.…`, `technical_interest.…`, `high_intent.…`); a lead with a server reference is `lead.<reference>` (the Worker knows it, for a future CAPI event).

| Site signal | Meta event | Type | Parameters | Scope |
|---|---|---|---|---|
| Page opened (with GA `page_view`) | `PageView` | standard | none | Once per page opened (`page:<seq>`) |
| Application page opened | `ViewContent` | standard | `content_name` (page name), `content_category` (area) | Once per page opened |
| Email / phone / WhatsApp link | `Contact` | standard | `contact_method`, `link_location`, `content_category` (area, application pages) | Once per method per page opened |
| Enquiry form started | `EnquiryStart` | custom | `content_category` (area, if any) | Once per page opened |
| Enquiry confirmed | `Lead` | standard | `content_category` = chosen interest | Once per reference per tab (`rtarium:leads`); without a reference once per page opened |
| Active 30 / 90 / 180 s | `EngagedVisit` / `DeepEngagement` / `HighEngagement` | custom | `engaged_seconds` | Once each per visit |
| Section read 15 active s | `SectionEngaged` | custom | `section_name`, `content_category` | Once per section per page opened |
| Third distinct page this visit | `MultiPageVisit` | custom | `pages` | Once per visit |
| Technical section 15 s, or a download | `TechnicalInterest` | custom | `via` (`section` / `download`), `content_category` | Once per visit (first trigger wins) |
| Contact link, form start or download | `HighIntent` | custom | `via` (`contact` / `enquiry_start` / `download`), `content_category` | Once per visit (first trigger wins) |
| File link (`download` attribute or `.pdf`) | `Download` | custom | `content_name` (file name), `link_location`, `content_category` | Once per file per page opened |

"Visit" = the open tab (`rtarium:signals`, cleared on withdraw). "Page opened" = each route change, counted in memory per load.

---

## 7. LinkedIn mapping

| Site signal | LinkedIn | ID |
|---|---|---|
| Page views | Counted by the Insight Tag itself (the page it loads on, then each route change) | Partner 11512657 |
| Enquiry confirmed (`lead`) | Conversion "RTARIUM - Enquiry sent (website form)" | 33557833 |
| File download (`download`) | Conversion "RTARIUM - Brochure or datasheet download" | 33557841 |
| Email / phone / WhatsApp link (`contact`) | Conversion "RTARIUM - Contact link (email, phone, WhatsApp)" | 33557849 |
| Everything else | Not sent (retargeting uses page URLs) | n/a |

Conversions inherit the hub's dedup (section 6). They send `{ conversion_id }` only; no event ID, no parameters.

---

## 8. Acquisition

### 8.1 Parameters read on landing

| Parameter | Used by | Note |
|---|---|---|
| `utm_source`, `utm_medium`, `utm_campaign`, `utm_id`, `utm_term`, `utm_content`, `utm_source_platform`, `utm_creative_format`, `utm_marketing_tactic` | GA4 session source/medium/campaign etc. | Passed to GA in `page_location`. Values cleaned (control characters removed, max 100 chars). |
| `ad_id`, `adset_id`, `placement` | GA4 event parameters on every event | Registered as event-scoped dims. |
| `fbclid` | Meta `_fbc` | Memory only until Accept; never in history. |
| Referrer host | Arrival label `from` (host name only) | Not sent by the site; GA reads the referrer itself. |

Any UTM tag or ad detail in the address starts a new arrival, replacing what the tab held.

### 8.2 Templates

| Channel | URL parameters |
|---|---|
| Meta ads (ad-level URL parameters) | `utm_source={{site_source_name}}&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_term={{adset.name}}&utm_content={{ad.name}}&utm_id={{campaign.id}}&ad_id={{ad.id}}&adset_id={{adset.id}}&placement={{placement}}` |
| LinkedIn ads (static, per ad) | `utm_source=linkedin&utm_medium=paid_social&utm_campaign=<campaign>&utm_content=<ad>` |
| Organic posts | `utm_source=<linkedin\|instagram\|facebook>&utm_medium=social&utm_campaign=<post or theme>` |
| Direct messages / WhatsApp shares | `utm_source=<linkedin\|whatsapp\|instagram>&utm_medium=social&utm_campaign=<outreach name>&utm_content=dm` |
| Email signature / newsletters | `utm_source=<sender or list>&utm_medium=email&utm_campaign=<name>` |

Rules: lower case, hyphens not spaces, one fixed name per campaign across platforms. LinkedIn supports dynamic UTM values in Campaign Manager; confirm the exact macro names there before using them, otherwise keep the static template. LinkedIn's own click ID (`li_fat_id`) is not held by the site (only `fbclid` is), so it reaches LinkedIn only if the visitor accepts on the landing page.

### 8.3 How attribution survives navigation

| Situation | Result |
|---|---|
| Accepts on the landing page | First `page_view` carries the landing UTM tags; GA attributes the session. |
| Moves on, then accepts (same load) | First `page_view` is the current page, but its `page_location` carries the arrival's tags (from memory). Attributed. |
| Moves on, reloads, then accepts | Arrival lost (memory only before an answer). Session counted as direct/referral. |
| Accepted, then reloads a later page | Labels read back from `history.state`; `reported` flag stops the tags being sent twice. `ad_id` etc. still attached to events. |
| New tab / later visit | No carry-over; GA's own cookie handles returning users. |

---

## 9. Reporting guide

Custom dimensions and metrics populate only from their registration date onward; earlier data cannot be backfilled. Event-scoped dimensions are set only on events that carry them, so filter by event name (e.g. Section name is empty for `page_view`).

### 9.1 "Pick a Meta or LinkedIn campaign and see what it did" (GA4 Explorations, Free form)

| Question | Rows (dimensions) | Values (metrics) | Filters |
|---|---|---|---|
| Sessions per campaign | Session campaign, Session source / medium | Sessions, Engaged sessions, Average engagement time per session | Session medium exactly `paid_social` (or `social`) |
| By ad / ad set | Session campaign, `ad_id`, `adset_id`, `placement`, Session manual ad content | Event count | Event name = `page_view` |
| Page journeys | Use a Path exploration: starting point Event = `session_start` or Page path; breakdown Page path and screen class | Event count | Segment: Session campaign = X |
| Section active time | Session campaign, Page path and screen class, Section name | Section seconds (sum), Event count | Event name = `section_view` |
| Revisits | Section name, Section visit | Event count | Event name = `section_view`, Section visit > 1 |
| Stepped content | Chapter name, Step name | Step seconds (sum), Event count | Event name = `step_view` |
| Clicks | Button text, Click location, Section name, Link URL | Event count | Event name = `button_click` (or `click_email`) |
| Product interest | Application area, Application name | Views, Total users | Event name = `page_view` |
| Downloads | Session campaign, File name / Link URL | Event count | Event name = `file_download` (preferred) |
| Enquiries | Session campaign, Interest | Key events, Event count | Event name = `generate_lead` |
| Form drop-off | Step name, Field, Reason | Event count | Event name in `form_start`, `form_step`, `form_error`, `form_send_failed` (Funnel exploration: `form_start` -> `form_step` step 2 -> step 3 -> `generate_lead`) |
| Engagement depth | Engagement threshold, Percent scrolled | Event count, Total users | Event name = `engagement_milestone` / `scroll` |

Campaign comparison: build a segment per campaign (Session campaign exactly X) and apply it to every tab, or add Session campaign as the first row dimension.

### 9.2 Looker Studio outline (12 pages)

Data source: GA4 connector, property 564456765. Page-level filter control: Session campaign, Session source / medium, Date range. Use one chart filter per event name as listed.

| # | Page | Charts | Fields |
|---|---|---|---|
| 1 | Overview | Scorecards, time series | Sessions, Total users, Engaged sessions, Engagement rate, Key events (`generate_lead`) |
| 2 | Acquisition | Table, bar | Session source / medium, Session campaign; Sessions, Engaged sessions, Key events |
| 3 | Meta campaigns | Table with drill-down | Session campaign, Session manual term (ad set), Session manual ad content (ad), `placement`, `ad_id`; Sessions, Event count (filter Session source contains facebook/instagram/fb/ig, medium `paid_social`) |
| 4 | LinkedIn campaigns | Table | Session campaign, Session manual ad content; Sessions, Engaged sessions, Key events (filter Session source = linkedin) |
| 5 | Landing pages and journeys | Table | Landing page + query string, Page path and screen class; Sessions, Views, Average engagement time |
| 6 | Section engagement | Table, heat-style bar | Page path, Section name, Section ID; Section seconds (sum), Event count, Section seconds / Event count (calculated: average read) — filter `section_view` |
| 7 | Stepped chapters | Table | Chapter name, Step name; Step seconds (sum), Event count — filter `step_view` |
| 8 | Scroll and engagement depth | Bar, scorecards | Percent scrolled (filter `scroll`), Engagement threshold (filter `engagement_milestone`); Event count, Total users |
| 9 | Clicks and CTAs | Table | Button text, Click location, Section name, Link URL; Event count — filter `button_click`; plus `click_email` by Link location |
| 10 | Product interest | Bar, table | Application area, Application name; Views (filter `page_view`); Interest (filter `generate_lead`) |
| 11 | Downloads and contacts | Table | File name / Link URL (filter `file_download`), Link location (filter `click_email`); Event count by Session campaign |
| 12 | Enquiry funnel and site health | Funnel / bars, table | Event name in `form_start`, `form_step`, `generate_lead`; Step name, Field, Reason (`form_error`, `form_send_failed`); Reason (`stage_fallback`), `not_found` and `exception` counts by Page path |

---

## 10. Deduplication rules and QA checklist

### 10.1 Rules

| Rule | Where |
|---|---|
| GA page views by hand only; tag's own page view and history-change page views off | `send_page_view: false` (before and in `config`); stream setting |
| Site sends scroll and `form_start`; GA's automatic versions off | stream settings |
| Marketing keys: per page `<kind>:<seq>`, per visit `visit:<key>` + `rtarium:signals`, per lead `lead:<ref>` + `rtarium:leads` | `marketing.ts` |
| Consent toggle on the same page never re-sends a marketing event | in-memory `sent` set |
| Arrival campaign tags go to GA once per visit, not on reload | `reported` flag in `history.state` |
| Engagement milestones survive reload | `rtarium:active` |
| Meta: no automatic events, no own PageView on load, no history watch | `autoConfig false`, `disablePushState`, base code without PageView |
| Lead event ID `lead.<reference>` ready for CAPI dedup | `marketingLead` |

### 10.2 QA checklist (run on a preview host: console shows `[analytics]`, `[meta]`, `[linkedin]`; on live use GA DebugView, Meta Test Events, LinkedIn Insight Tag status)

| # | Step | Expect |
|---|---|---|
| 1 | Open a tagged URL in a fresh tab; do not answer | No requests to Google, Meta or LinkedIn; no cookies; `history.state` has no `rtarium:arrival` |
| 2 | Move to another page, then Accept | One `page_view` whose `page_location` has the landing UTM tags; Meta `PageView`; `_fbc` set if `fbclid` was on the landing URL |
| 3 | Reload | New `page_view` without UTM tags; `ad_id`/`adset_id`/`placement` still on events; no second `EngagedVisit` for thresholds already passed |
| 4 | Decline in a fresh tab | Nothing loads; `ga-disable` set; no cookies |
| 5 | Withdraw after Accept | `_ga*`, `_fbp`, `_fbc`, `li_*` gone; Meta localStorage entries gone after 2 s; `rtarium:active/signals/pages/leads` gone; page reloads once (live) |
| 6 | Navigate A -> B -> A | Three `page_view`s and three Meta `PageView`s; `MultiPageVisit` only after a third distinct path |
| 7 | Scroll a long page to the end | `scroll` 25, 50, 75, 90 once each; none on a page that fits the window |
| 8 | Read a section 20 s, move on, come back | `section_view` with `section_visit` 1 then 2; `SectionEngaged` once |
| 9 | Leave the tab idle 40 s / hide it | Seconds stop after 30 s idle and while hidden; `section_view` flushed on hide |
| 10 | Stepped chapter: step through | One `step_view` per step read ≥1 s |
| 11 | Active 30/90/180 s | One `engagement_milestone` each; Meta engaged events once |
| 12 | Click the data sheet link twice on one page | Two `button_click` (`download: true`) and GA `file_download`; one Meta `Download`, one LinkedIn 33557841, `TechnicalInterest`/`HighIntent` once per visit |
| 13 | Click an email link | `click_email` (no `button_click`); Meta `Contact`; LinkedIn 33557849 |
| 14 | Focus the enquiry form, skip a required field | `form_start` once; `form_error` with `field`; Meta `EnquiryStart`, `HighIntent` |
| 15 | Send with network off / server error | `form_send_failed` with `reason`; no lead |
| 16 | Send successfully | `generate_lead` with `interest`; Meta `Lead` with eventID `lead.<reference>`; LinkedIn 33557833 |
| 17 | Resend the same enquiry (same reference) | No second GA `generate_lead`, Meta Lead or LinkedIn Lead |
| 18 | Open a missing URL | `page_view` with `content_group: not-found`, then `not_found` |
| 19 | Check CSP in console | No blocked requests to GA/Meta/LinkedIn; Google Ads hosts blocked |

---

## 11. Known limitations

| Limitation | Effect |
|---|---|
| LinkedIn has no consent off switch | Withdrawing reloads the page once. |
| Arrival is memory-only before Accept | A visitor who moves on and reloads before accepting loses UTM tags, ad details and `fbclid`. |
| `li_fat_id` not held by the site | LinkedIn click matching is lost if the visitor leaves the landing URL before accepting. |
| No Conversions API yet | Meta and LinkedIn see only consented browser events; ad blockers and ITP reduce counts. Lead event IDs are ready for CAPI dedup. |
| No Web Vitals yet | No performance events beyond `stage_fallback` and `exception`. |
| Google Ads | Linked to the property, but consent mode denies ad storage and the CSP blocks Google Ads hosts: no Google Ads conversions or remarketing from this site. |
| GA4 processing | Standard reports lag 24 to 48 h; high-cardinality dims (Button text, Link URL) can fall into `(other)`. Thresholding is unlikely with Google signals off but can still apply to small counts. |
| Custom definitions | Not retroactive; `step_number`, `method`, `description`, `detail`, `download` and `page_path` are sent but not registered. |
| Audiences | Meta and LinkedIn audiences need minimum sizes (LinkedIn 300 matched members) before they serve. |
| Downloads in GA | Count downloads with `file_download` (Google's own). The same click also sends `button_click` with `download: true`; that is a click, not a second download, so don't add the two. |
| Consent rate | Everything above covers consenting visitors only; Cloudflare's own analytics is the only unconsented count. |
| Phone and WhatsApp | Supported by the click capture, but the site has no `tel:` or WhatsApp links today, so the Contact conversion fires for email only. |
