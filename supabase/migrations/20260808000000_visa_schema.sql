-- Core reference + eligibility schema: countries, visa pathways, eligibility
-- rules, applicant profiles, and saved eligibility check results.

create type visa_category as enum (
  'work',
  'study',
  'business',
  'permanent_residency',
  'investor',
  'family',
  'working_holiday'
);

create type education_level as enum (
  'high_school',
  'diploma',
  'bachelors',
  'masters',
  'phd'
);

create type criterion_operator as enum (
  'gte',
  'lte',
  'eq',
  'in',
  'between'
);

create type immigration_goal as enum (
  'work',
  'study',
  'business',
  'permanent_residency',
  'family',
  'exploring'
);

create type marital_status as enum (
  'single',
  'married',
  'other'
);

create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reference data: countries, visa pathways, eligibility criteria
-- ---------------------------------------------------------------------------

create table public.countries (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  iso_code char(2) not null unique,
  flag_emoji text not null,
  region text not null,
  summary text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger countries_set_updated_at
  before update on public.countries
  for each row execute function public.set_updated_at();

create table public.visa_pathways (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries(id) on delete cascade,
  name text not null,
  slug text not null,
  category visa_category not null,
  summary text,
  processing_time_min_months numeric,
  processing_time_max_months numeric,
  typical_cost_usd numeric,
  official_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (country_id, slug)
);

create index visa_pathways_country_id_idx on public.visa_pathways (country_id);
create index visa_pathways_category_idx on public.visa_pathways (category);

create trigger visa_pathways_set_updated_at
  before update on public.visa_pathways
  for each row execute function public.set_updated_at();

-- A pathway's eligibility rules, modeled as data so the checker is a rules
-- engine rather than hardcoded per-country logic. `field_key` matches a
-- column/key on the applicant profile (e.g. "age", "years_work_experience").
-- Hard requirements (is_required = true) must be met to qualify at all;
-- the rest contribute to a weighted match score.
create table public.eligibility_criteria (
  id uuid primary key default gen_random_uuid(),
  pathway_id uuid not null references public.visa_pathways(id) on delete cascade,
  field_key text not null,
  label text not null,
  operator criterion_operator not null,
  value jsonb not null,
  is_required boolean not null default true,
  weight numeric not null default 1,
  created_at timestamptz not null default now()
);

create index eligibility_criteria_pathway_id_idx on public.eligibility_criteria (pathway_id);

-- ---------------------------------------------------------------------------
-- Applicant profile (one row per user, drives the eligibility checker)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  date_of_birth date,
  nationality char(2),
  current_country char(2),
  highest_education education_level,
  field_of_study text,
  years_work_experience numeric,
  occupation text,
  annual_income_usd numeric,
  liquid_funds_usd numeric,
  english_proficiency_score numeric,
  marital_status marital_status,
  dependents_count integer not null default 0,
  primary_goal immigration_goal,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-provision an empty profile row when a user signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Saved eligibility checks (a run of the checker) + per-pathway results
-- ---------------------------------------------------------------------------

create table public.eligibility_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  profile_snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create index eligibility_checks_user_id_idx on public.eligibility_checks (user_id);

create table public.eligibility_results (
  id uuid primary key default gen_random_uuid(),
  check_id uuid not null references public.eligibility_checks(id) on delete cascade,
  pathway_id uuid not null references public.visa_pathways(id) on delete cascade,
  score numeric not null,
  meets_requirements boolean not null,
  unmet_criteria jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create index eligibility_results_check_id_idx on public.eligibility_results (check_id);
create index eligibility_results_pathway_id_idx on public.eligibility_results (pathway_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.countries enable row level security;
create policy "Countries are viewable by everyone"
  on public.countries for select
  to anon, authenticated
  using (true);

alter table public.visa_pathways enable row level security;
create policy "Active visa pathways are viewable by everyone"
  on public.visa_pathways for select
  to anon, authenticated
  using (is_active = true);

alter table public.eligibility_criteria enable row level security;
create policy "Eligibility criteria are viewable by everyone"
  on public.eligibility_criteria for select
  to anon, authenticated
  using (true);

alter table public.profiles enable row level security;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id);

alter table public.eligibility_checks enable row level security;
create policy "Users can view own eligibility checks"
  on public.eligibility_checks for select
  to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can insert own eligibility checks"
  on public.eligibility_checks for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

alter table public.eligibility_results enable row level security;
create policy "Users can view own eligibility results"
  on public.eligibility_results for select
  to authenticated
  using (
    exists (
      select 1 from public.eligibility_checks
      where eligibility_checks.id = eligibility_results.check_id
        and eligibility_checks.user_id = (select auth.uid())
    )
  );
create policy "Users can insert results for own checks"
  on public.eligibility_results for insert
  to authenticated
  with check (
    exists (
      select 1 from public.eligibility_checks
      where eligibility_checks.id = eligibility_results.check_id
        and eligibility_checks.user_id = (select auth.uid())
    )
  );
