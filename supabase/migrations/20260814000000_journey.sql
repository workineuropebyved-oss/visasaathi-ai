-- Candidate Dashboard journey model: a DB-driven catalog of the product's
-- fixed stage sequence (journey_stages), per-user progress against it
-- (user_journey_progress), and the profile fields needed to know a user's
-- current stage and target goal/country.
--
-- Stage behavior (what "complete" means, what page it links to) lives in
-- code (lib/journey.ts), keyed by the same `key` values seeded below. This
-- table owns display data (labels, order, active/inactive visibility) and
-- the per-user completion audit trail, not stage logic.

create table public.journey_stages (
  key text primary key,
  sort_order smallint not null unique,
  label text not null,
  short_label text not null,
  description text not null,
  phase text not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger journey_stages_set_updated_at
  before update on public.journey_stages
  for each row execute function public.set_updated_at();

-- Full 18-stage long-term catalog. Only the first 6 are active in V1 — the
-- rest exist so future stages can be turned on (is_active = true) without
-- a dashboard redesign. Order follows real data dependencies already
-- encoded in this app's schema (eligibility -> recommendation -> resume),
-- not the raw narrative order of the original product brief.
insert into public.journey_stages
  (key, sort_order, label, short_label, description, phase, is_active)
values
  ('welcome', 1, 'Welcome', 'Welcome', 'Say hello and get oriented.', 'prepare', true),
  ('goal', 2, 'Your Goal', 'Goal', 'Tell us what you''re trying to do.', 'prepare', true),
  ('profile', 3, 'Your Profile', 'Profile', 'Share your background so we can match you accurately.', 'prepare', true),
  ('eligibility', 4, 'Eligibility Check', 'Eligibility', 'See which visa pathways you currently qualify for.', 'match', true),
  ('country_recommendation', 5, 'Country Match', 'Country Match', 'Get your ranked country recommendations.', 'match', true),
  ('resume', 6, 'Resume', 'Resume', 'Build a resume tailored to your target country.', 'documents', true),
  ('cover_letter', 7, 'Cover Letter', 'Cover Letter', 'Write a cover letter tailored to your target role.', 'documents', false),
  ('job_discovery', 8, 'Job Discovery', 'Job Search', 'Find open roles matching your profile.', 'apply', false),
  ('job_applications', 9, 'Applications', 'Applications', 'Apply to roles that fit your goal.', 'apply', false),
  ('application_tracking', 10, 'Application Tracking', 'Tracking', 'Track responses and follow-ups.', 'apply', false),
  ('interview_prep', 11, 'Interview Prep', 'Interview Prep', 'Prepare for interviews with target employers.', 'interview', false),
  ('interview', 12, 'Interview', 'Interview', 'Complete your interviews.', 'interview', false),
  ('offer_received', 13, 'Offer', 'Offer', 'Review and accept a job offer.', 'interview', false),
  ('work_permit_prep', 14, 'Work Permit Prep', 'Work Permit', 'Prepare your work permit documents.', 'immigrate', false),
  ('visa_embassy_prep', 15, 'Visa/Embassy Prep', 'Visa Prep', 'Prepare for your visa and embassy appointment.', 'immigrate', false),
  ('immigration_prep', 16, 'Immigration Prep', 'Immigration Prep', 'Finalize your immigration paperwork.', 'immigrate', false),
  ('arrival_settlement', 17, 'Arrival & Settlement', 'Arrival', 'Settle in after you arrive.', 'settle', false),
  ('pr_pathway', 18, 'Long-Term / PR', 'PR Pathway', 'Plan your long-term or permanent residency pathway.', 'settle', false);

alter table public.journey_stages enable row level security;
create policy "Journey stages are viewable by everyone"
  on public.journey_stages for select
  to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- Per-user journey state
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column journey_stage text not null default 'welcome'
    references public.journey_stages (key),
  add column journey_completed_at jsonb not null default '{}',
  add column target_country_id uuid references public.countries (id);

create table public.user_journey_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  stage_key text not null references public.journey_stages (key),
  completed_at timestamptz not null default now(),
  unique (user_id, stage_key)
);

create index user_journey_progress_user_id_idx on public.user_journey_progress (user_id);

alter table public.user_journey_progress enable row level security;

create policy "Users can view own journey progress"
  on public.user_journey_progress for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own journey progress"
  on public.user_journey_progress for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Backfill: existing users must not be forced back through onboarding.
-- This waterfall mirrors the isComplete() checks in lib/journey.ts exactly
-- — keep the two in sync if either changes. Evaluated most-advanced-first.
-- ---------------------------------------------------------------------------

update public.profiles p
set journey_stage = case
  when exists (
    select 1 from public.resumes r where r.user_id = p.id
  ) then 'cover_letter'
  when exists (
    select 1 from public.country_recommendations cr
    join public.recommendation_runs rr on rr.id = cr.run_id
    where rr.user_id = p.id
  ) then 'resume'
  when exists (
    select 1 from public.eligibility_checks ec where ec.user_id = p.id
  ) then 'country_recommendation'
  when p.full_name is not null
    and p.highest_education is not null
    and p.years_work_experience is not null
    and p.occupation is not null
    and p.primary_goal is not null
  then 'eligibility'
  when p.primary_goal is not null then 'profile'
  when p.full_name is not null then 'goal'
  else 'welcome'
end;

-- Backfill the completion audit trail for every stage strictly before each
-- user's computed current stage.
insert into public.user_journey_progress (user_id, stage_key, completed_at)
select p.id, s.key, now()
from public.profiles p
cross join public.journey_stages s
where s.sort_order < (
  select js.sort_order from public.journey_stages js where js.key = p.journey_stage
)
on conflict (user_id, stage_key) do nothing;

update public.profiles p
set journey_completed_at = (
  select coalesce(jsonb_object_agg(ujp.stage_key, ujp.completed_at), '{}'::jsonb)
  from public.user_journey_progress ujp
  where ujp.user_id = p.id
);
