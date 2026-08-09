-- Country recommendation feature: salary reference data on visa_pathways,
-- plus saved recommendation runs so users can revisit past results.

alter table public.visa_pathways
  add column salary_min_usd numeric,
  add column salary_max_usd numeric;

create type recommendation_difficulty as enum ('easy', 'medium', 'hard');

-- One row per "generate my recommendations" action.
create table public.recommendation_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  eligibility_check_id uuid references public.eligibility_checks (id) on delete set null,
  created_at timestamptz not null default now()
);

create index recommendation_runs_user_id_idx on public.recommendation_runs (user_id);

-- Up to 3 ranked countries per run. Salary/processing-time/reasons are
-- snapshotted at generation time so a saved recommendation reads the same
-- way later even if the underlying pathway reference data changes.
create table public.country_recommendations (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.recommendation_runs (id) on delete cascade,
  rank smallint not null check (rank between 1 and 3),
  country_id uuid not null references public.countries (id) on delete cascade,
  pathway_id uuid not null references public.visa_pathways (id) on delete cascade,
  match_score numeric not null,
  difficulty recommendation_difficulty not null,
  match_reasons jsonb not null default '[]',
  next_steps jsonb not null default '[]',
  salary_min_usd numeric,
  salary_max_usd numeric,
  processing_time_min_months numeric,
  processing_time_max_months numeric,
  created_at timestamptz not null default now(),
  unique (run_id, rank)
);

create index country_recommendations_run_id_idx on public.country_recommendations (run_id);

alter table public.recommendation_runs enable row level security;
create policy "Users can view own recommendation runs"
  on public.recommendation_runs for select
  to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can insert own recommendation runs"
  on public.recommendation_runs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

alter table public.country_recommendations enable row level security;
create policy "Users can view own country recommendations"
  on public.country_recommendations for select
  to authenticated
  using (
    exists (
      select 1 from public.recommendation_runs
      where recommendation_runs.id = country_recommendations.run_id
        and recommendation_runs.user_id = (select auth.uid())
    )
  );
create policy "Users can insert recommendations for own runs"
  on public.country_recommendations for insert
  to authenticated
  with check (
    exists (
      select 1 from public.recommendation_runs
      where recommendation_runs.id = country_recommendations.run_id
        and recommendation_runs.user_id = (select auth.uid())
    )
  );
