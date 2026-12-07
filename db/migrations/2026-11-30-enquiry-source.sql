-- 2026-11-30: where each website enquiry came from (worker/contact.ts, src/content/touch.ts). Run in pgAdmin, as
-- postgres, on the database rtarium, BEFORE deploying the new Worker: the new Worker writes these columns, and an
-- enquiry sent to it before they exist would fail to save.
--
-- Safe to run twice (IF NOT EXISTS). Three new columns, all optional; existing enquiries keep them empty.
-- No new grants: rtarium_app's INSERT and SELECT on enquiries are table-wide, so they cover new columns.
--
--   first_touch   the first campaign link or referring site known for the visitor, within 90 days (kept in the browser
--                 only if they accepted cookies)
--   latest_touch  the latest one (this visit's, or, if they accepted cookies, an earlier one's within 90 days)
--   country       the two-letter country Cloudflare placed the request in
--
-- A touch looks like: {"source":"linkedin","medium":"paid_social","campaign":"c3-partner","content":"f7-a10-gcc",
--                      "term":"manufacturer","page":"/wall-panels/","day":"2026-12-09"}
-- and, from a Meta ad, also "campaign_id", "ad_id", "adset_id" and "placement". Never a click ID or anything personal.
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS first_touch jsonb;
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS latest_touch jsonb;
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS country varchar(2);

-- Check: should list the three new columns.
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'enquiries' AND column_name IN ('first_touch', 'latest_touch', 'country');

-- Reading it later, e.g. enquiries by campaign and audience:
-- SELECT ref, created_at, country, latest_touch->>'source' AS source, latest_touch->>'campaign' AS campaign,
--        latest_touch->>'content' AS flight_asset_market, latest_touch->>'term' AS audience,
--        latest_touch->>'ad_id' AS ad_id, latest_touch->>'placement' AS placement,
--        first_touch->>'source' AS first_source
-- FROM public.enquiries ORDER BY created_at DESC;
