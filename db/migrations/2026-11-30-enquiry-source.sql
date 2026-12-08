-- 2026-11-30: where each website enquiry came from (worker/contact.ts, src/content/touch.ts). Run in pgAdmin, as
-- postgres, on the database rtarium, BEFORE deploying the new Worker: the new Worker writes these columns, and an
-- enquiry sent to it before they exist would fail to save.
--
-- Safe to run twice (IF NOT EXISTS). Three new columns, all optional and without defaults; existing enquiries keep them
-- empty and are not rewritten. The website's login (rtarium_app) needs no new grants: its INSERT and SELECT on enquiries
-- are table-wide, so they cover new columns. Changing the table, though, needs its owner (or a member of the owner's
-- role): step 1 checks the login running this file.
--
-- Adding a column takes a brief exclusive lock on enquiries. If something holds the table (a long-running query or an
-- open transaction), the ALTER would wait, and new enquiries would queue behind it. So step 2 runs in one transaction
-- with a 3-second lock timeout: if the lock is not free, it stops with "canceling statement due to lock timeout",
-- nothing is changed, and it can simply be run again a minute later.
--
--   first_touch   the first campaign link or referring site known for the visitor, within 90 days (kept in the browser
--                 only if they accepted cookies)
--   latest_touch  the latest one (this visit's, or, if they accepted cookies, an earlier one's within 90 days)
--   country       the two-letter country Cloudflare placed the request in
--
-- A touch looks like: {"source":"linkedin","medium":"paid_social","campaign":"c3-partner","content":"f7-a10-gcc",
--                      "term":"manufacturer","page":"/wall-panels/","day":"2026-12-09"}
-- and, from a Meta ad, also "campaign_id", "ad_id", "adset_id" and "placement". Never a click ID or anything personal.

-- Step 1 (read only): can this login change the table? can_alter must be true.
SELECT t.tableowner, current_user AS signed_in_as, pg_has_role(current_user, t.tableowner, 'USAGE') AS can_alter
FROM pg_tables t
WHERE t.schemaname = 'public' AND t.tablename = 'enquiries';

-- Step 2: the change, all or nothing, giving up after 3 s rather than holding up enquiries.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS first_touch jsonb;
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS latest_touch jsonb;
ALTER TABLE public.enquiries ADD COLUMN IF NOT EXISTS country varchar(2);
COMMIT;

-- Step 3 (read only), check: should list the three new columns.
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'enquiries' AND column_name IN ('first_touch', 'latest_touch', 'country');

-- Reading it later, e.g. enquiries by campaign and audience:
-- SELECT ref, created_at, country, latest_touch->>'source' AS source, latest_touch->>'campaign' AS campaign,
--        latest_touch->>'content' AS flight_asset_market, latest_touch->>'term' AS audience,
--        latest_touch->>'ad_id' AS ad_id, latest_touch->>'placement' AS placement,
--        first_touch->>'source' AS first_source
-- FROM public.enquiries ORDER BY created_at DESC;
