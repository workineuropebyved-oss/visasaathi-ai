-- Resume Builder: one row per saved resume, optionally tailored to one of
-- the user's saved country recommendations. Country/pathway name are
-- snapshotted at creation time (same pattern as country_recommendations)
-- so a resume still reads correctly if the recommendation is later gone.
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recommendation_id uuid references public.country_recommendations (id) on delete set null,
  country_name text,
  pathway_name text,
  title text not null default 'Untitled resume',
  full_name text,
  email text,
  phone text,
  location text,
  summary text,
  skills jsonb not null default '[]',
  work_experience jsonb not null default '[]',
  education jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index resumes_user_id_idx on public.resumes (user_id);

create trigger resumes_set_updated_at
  before update on public.resumes
  for each row execute function public.set_updated_at();

alter table public.resumes enable row level security;

create policy "Users can view own resumes"
  on public.resumes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own resumes"
  on public.resumes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own resumes"
  on public.resumes for update
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can delete own resumes"
  on public.resumes for delete
  to authenticated
  using ((select auth.uid()) = user_id);
