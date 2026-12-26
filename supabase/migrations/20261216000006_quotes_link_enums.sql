-- Co-oppetition Quotes link, part 1 of 2: new enum values. Kept in their own
-- migration because Postgres can't use a new enum value in the transaction that
-- adds it.
--   needs_site: a job made from an accepted quote, waiting for the owner to pin
--               its site on the map (no crew can clock in until then).
--   apps:       links to other Co-oppetition apps (Quotes).

set search_path = timeclock, extensions, public;

alter type job_status add value if not exists 'needs_site';
alter type integration_kind add value if not exists 'apps';
