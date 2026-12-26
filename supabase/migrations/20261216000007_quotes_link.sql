-- Co-oppetition Quotes link, part 2 of 2. An accepted quote becomes a job
-- (found again through external_ids, provider 'coop_quotes'), with its quoted
-- labour hours as a budget. Approved hours go back to Quotes on request.
-- Safe to run more than once.

set search_path = timeclock, extensions, public;

-- A job from a quote has an address but no map pin yet. Only such a job may
-- be without coordinates, and both are set together.
alter table jobs alter column lat drop not null;
alter table jobs alter column lng drop not null;
alter table jobs drop constraint if exists jobs_site_pinned;
alter table jobs add constraint jobs_site_pinned check (
  (lat is null) = (lng is null) and (lat is not null or status = 'needs_site')
);

-- Labour budget: total quoted hours, and quoted hours per cost code
-- ({ "<cost_code_id>": hours }). Null / empty when the quote had no hours.
alter table jobs add column if not exists budget_hours numeric check (budget_hours >= 0);
alter table jobs add column if not exists cost_code_budgets jsonb not null default '{}'
  check (jsonb_typeof(cost_code_budgets) = 'object');
