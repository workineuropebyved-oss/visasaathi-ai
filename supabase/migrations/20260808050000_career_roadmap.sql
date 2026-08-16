-- Career Roadmap: one roadmap per "generate" action, optionally tailored to
-- a saved country recommendation (country/pathway name snapshotted, same
-- pattern as resumes), with an ordered list of milestones the user can
-- check off, edit, or add to.
create type roadmap_milestone_category as enum (
  'skill_gap',
  'documents',
  'application',
  'decision',
  'travel',
  'settlement',
  'other'
);

create table public.career_roadmaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recommendation_id uuid references public.country_recommendations (id) on delete set null,
  country_name text,
  pathway_name text,
  title text not null default 'My Roadmap',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index career_roadmaps_user_id_idx on public.career_roadmaps (user_id);

create trigger career_roadmaps_set_updated_at
  before update on public.career_roadmaps
  for each row execute function public.set_updated_at();

create table public.roadmap_milestones (
  id uuid primary key default gen_random_uuid(),
  roadmap_id uuid not null references public.career_roadmaps (id) on delete cascade,
  title text not null,
  description text,
  category roadmap_milestone_category not null default 'other',
  target_date date,
  is_complete boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index roadmap_milestones_roadmap_id_idx on public.roadmap_milestones (roadmap_id);

create trigger roadmap_milestones_set_updated_at
  before update on public.roadmap_milestones
  for each row execute function public.set_updated_at();

alter table public.career_roadmaps enable row level security;

create policy "Users can view own roadmaps"
  on public.career_roadmaps for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own roadmaps"
  on public.career_roadmaps for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own roadmaps"
  on public.career_roadmaps for update
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can delete own roadmaps"
  on public.career_roadmaps for delete
  to authenticated
  using ((select auth.uid()) = user_id);

alter table public.roadmap_milestones enable row level security;

create policy "Users can view own roadmap milestones"
  on public.roadmap_milestones for select
  to authenticated
  using (
    exists (
      select 1 from public.career_roadmaps
      where career_roadmaps.id = roadmap_milestones.roadmap_id
        and career_roadmaps.user_id = (select auth.uid())
    )
  );

create policy "Users can insert own roadmap milestones"
  on public.roadmap_milestones for insert
  to authenticated
  with check (
    exists (
      select 1 from public.career_roadmaps
      where career_roadmaps.id = roadmap_milestones.roadmap_id
        and career_roadmaps.user_id = (select auth.uid())
    )
  );

create policy "Users can update own roadmap milestones"
  on public.roadmap_milestones for update
  to authenticated
  using (
    exists (
      select 1 from public.career_roadmaps
      where career_roadmaps.id = roadmap_milestones.roadmap_id
        and career_roadmaps.user_id = (select auth.uid())
    )
  );

create policy "Users can delete own roadmap milestones"
  on public.roadmap_milestones for delete
  to authenticated
  using (
    exists (
      select 1 from public.career_roadmaps
      where career_roadmaps.id = roadmap_milestones.roadmap_id
        and career_roadmaps.user_id = (select auth.uid())
    )
  );
