# Candidate Dashboard (V1: Journey Foundation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the flat feature-grid `/dashboard` with a journey-centric dashboard (greeting, progress, one next step, blocker, goal/profile summary, resume status, recent activity), backed by a DB-driven stage catalog and per-user progress tracking.

**Architecture:** A new `journey_stages` reference table (18 rows, 6 active in V1) plus `user_journey_progress` (append-only per-user completion audit) and three new `profiles` columns (`journey_stage`, `journey_completed_at`, `target_country_id`). Stage *behavior* (completion checks, next-action copy, blocked-reason copy) lives in a pure TypeScript module, `lib/journey.ts`; a small I/O helper, `lib/journey-advance.ts`, writes stage advancement from each feature's existing save flow (profile form, eligibility checker, resume creation, plus a new onboarding form).

**Tech Stack:** Next.js 16 App Router, Supabase (Postgres + `@supabase/ssr`), TypeScript, Tailwind v4, `@base-ui/react` components (existing `components/ui/*`).

**Source spec:** `docs/superpowers/specs/2026-08-14-candidate-dashboard-design.md`

## Global Constraints

- No test framework is installed in this repo (`package.json` has no `jest`/`vitest`/`playwright`). Verify pure logic (`lib/journey.ts`) with a throwaway `npx tsx` script that asserts real behavior, then delete the script — this is the established convention already used for `lib/eligibility.ts`/`lib/recommendations.ts` in this codebase. Verify UI and Supabase-writing code with `npm run lint`, `npx tsc --noEmit`, `npm run build`, and manual dev-server checks — there is no automated UI/integration test harness to add one to.
- Follow existing conventions exactly: a local `type Profile = Database["public"]["Tables"]["profiles"]["Row"]` alias per file (not a shared export); Base UI's `render={<Link href="..." />}` prop for link-styled buttons/badges; `data-icon="inline-start"`/`"inline-end"` on `lucide-react` icons inside `Button`; client components call `createClient()` from `lib/supabase/client.ts` directly for mutations (no server actions/route handlers used for writes elsewhere in this app).
- This is Next.js 16 — dynamic route `params`/`searchParams` are `Promise<...>` and must be `await`ed (already followed by every existing route in this repo; keep doing so).
- Every new Supabase table must have RLS enabled with explicit policies in the same migration that creates it — no table goes live without one.
- Never commit `.env.local`; never log secrets.
- **Known deviation from the spec's literal wording, discovered during planning:** Section 4.1 of the spec says the onboarding redirect belongs in `app/dashboard/layout.tsx`. Next.js App Router server layouts have no reliable, version-safe way to read the current pathname to exclude `/dashboard/onboarding` itself from that redirect, which would otherwise create a redirect loop. Task 15 instead puts the "redirect into onboarding" check in `app/dashboard/page.tsx` (the actual `/dashboard` route) and leaves `app/dashboard/layout.tsx` untouched. This still satisfies the spec's acceptance criterion ("a user visiting `/dashboard` is redirected to onboarding") without the loop risk; nested pages like `/dashboard/eligibility` simply won't force-redirect a `welcome`-stage user, which is out of scope for V1.
- **Known addition beyond the spec, discovered during planning:** the spec gives `target_country_id` exactly one write path (the new onboarding form, reachable only while `journey_stage === 'welcome'`). Every user who completes onboarding, plus every backfilled existing user, would then have no way to ever change their target country. Task 6 adds a small "Target country" field to the existing `profile-form.tsx` (next to the existing `primary_goal` field it already has) so it's editable long-term, not just at onboarding.

---

### Task 1: Journey schema migration (catalog, per-user progress, profile columns, backfill)

**Files:**
- Create: `supabase/migrations/20260814000000_journey.sql`

**Interfaces:**
- Produces: table `journey_stages(key, sort_order, label, short_label, description, phase, is_active, created_at, updated_at)`; table `user_journey_progress(id, user_id, stage_key, completed_at)`; new columns on `profiles`: `journey_stage text not null default 'welcome'`, `journey_completed_at jsonb not null default '{}'`, `target_country_id uuid`.

There is no automated migration runner in this project (migrations are applied manually against Supabase, per existing project convention). This task's "test" is a careful read-through plus the manual verification query in Step 3.

- [ ] **Step 1: Write the migration**

```sql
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
```

- [ ] **Step 2: Re-read the file once for order-of-operations correctness**

Confirm: `journey_stages` is created and seeded (including the `'welcome'` row) *before* `alter table public.profiles add column journey_stage ... references public.journey_stages(key)` — the FK needs `'welcome'` to already exist when Postgres validates every existing row's new default value. If the order is wrong, fix it before proceeding.

- [ ] **Step 3: Apply the migration and verify manually**

Apply this migration file the same way every prior migration in `supabase/migrations/` has been applied to the project's Supabase instance. Then run, via the Supabase SQL editor or `psql`:

```sql
select key, sort_order, is_active from public.journey_stages order by sort_order;
select id, journey_stage, journey_completed_at, target_country_id from public.profiles limit 5;
```

Expected: 18 rows in `journey_stages`, the first 6 with `is_active = true`. Existing profile rows show a `journey_stage` other than `'welcome'` if they already had eligibility checks, recommendations, or resumes — not all forced to `'welcome'`.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260814000000_journey.sql
git commit -m "feat: add journey_stages catalog, user_journey_progress, and profile journey columns"
```

---

### Task 2: Extend `types/database.ts` with the new tables and profile columns

**Files:**
- Modify: `types/database.ts` (profiles table block, ~line 153-194; end of `Tables` object, ~line 495)

**Interfaces:**
- Consumes: nothing new.
- Produces: `Database["public"]["Tables"]["journey_stages"]["Row"]`, `Database["public"]["Tables"]["user_journey_progress"]["Row"]`, and `Database["public"]["Tables"]["profiles"]["Row"]` gaining `journey_stage: string`, `journey_completed_at: unknown`, `target_country_id: string | null`. Every later task's `Profile` type comes from this file.

- [ ] **Step 1: Add the three new columns to the `profiles` table block**

In `types/database.ts`, inside `profiles.Row` (after `primary_goal: ImmigrationGoal | null` and before `created_at: string`):

```ts
          primary_goal: ImmigrationGoal | null
          journey_stage: string
          journey_completed_at: unknown
          target_country_id: string | null
          created_at: string
          updated_at: string
```

Inside `profiles.Insert` (after `primary_goal?: ImmigrationGoal | null` and before `created_at?: string`):

```ts
          primary_goal?: ImmigrationGoal | null
          journey_stage?: string
          journey_completed_at?: unknown
          target_country_id?: string | null
          created_at?: string
          updated_at?: string
```

Add a `Relationships` entry to the `profiles` table (currently `Relationships: []`):

```ts
        Relationships: [
          {
            foreignKeyName: "profiles_target_country_id_fkey"
            columns: ["target_country_id"]
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
```

- [ ] **Step 2: Add the `journey_stages` and `user_journey_progress` table blocks**

Insert right before the closing `Views: Record<string, never>` line (currently line ~497), as two new entries inside `Tables`:

```ts
      journey_stages: {
        Row: {
          key: string
          sort_order: number
          label: string
          short_label: string
          description: string
          phase: string
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          key: string
          sort_order: number
          label: string
          short_label: string
          description: string
          phase: string
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database["public"]["Tables"]["journey_stages"]["Insert"]>
        Relationships: []
      }
      user_journey_progress: {
        Row: {
          id: string
          user_id: string
          stage_key: string
          completed_at: string
        }
        Insert: {
          id?: string
          user_id: string
          stage_key: string
          completed_at?: string
        }
        Update: Partial<
          Database["public"]["Tables"]["user_journey_progress"]["Insert"]
        >
        Relationships: [
          {
            foreignKeyName: "user_journey_progress_stage_key_fkey"
            columns: ["stage_key"]
            referencedRelation: "journey_stages"
            referencedColumns: ["key"]
          },
        ]
      }
```

- [ ] **Step 3: Verify with tsc**

Run: `npx tsc --noEmit`
Expected: no new errors (existing unrelated errors, if any, are out of scope — but there should be none, since nothing consumes these fields yet).

- [ ] **Step 4: Commit**

```bash
git add types/database.ts
git commit -m "feat: add journey_stages/user_journey_progress types and profiles journey columns"
```

---

### Task 3: `lib/journey.ts` — pure stage rules, profile completion, recent-activity aggregation

**Files:**
- Create: `lib/journey.ts`

**Interfaces:**
- Consumes: `Database["public"]["Tables"]["profiles"]["Row"]` (Task 2).
- Produces (used by Tasks 6-9 and 15):
  - `type ActiveStageKey = "welcome" | "goal" | "profile" | "eligibility" | "country_recommendation" | "resume"`
  - `interface StageContext { profile: Profile; hasEligibilityCheck: boolean; hasRecommendation: boolean; hasResume: boolean }`
  - `function isStageComplete(stageKey: string, ctx: StageContext): boolean`
  - `function getNextAction(stageKey: string, ctx: StageContext): { label: string; href: string }`
  - `function getBlockedReason(stageKey: string, ctx: StageContext): string | null`
  - `interface ProfileCompletion { percent: number; missingFields: string[] }`
  - `function calculateProfileCompletion(profile: Profile): ProfileCompletion`
  - `interface ActivityItem { id: string; label: string; date: string; href: string }`
  - `function buildRecentActivity(input: {...}): ActivityItem[]` (exact input shape in Step 1 below)

- [ ] **Step 1: Write `lib/journey.ts`**

```ts
import type { Database } from "@/types/database"

type Profile = Database["public"]["Tables"]["profiles"]["Row"]

export type ActiveStageKey =
  | "welcome"
  | "goal"
  | "profile"
  | "eligibility"
  | "country_recommendation"
  | "resume"

export const ACTIVE_STAGE_ORDER: ActiveStageKey[] = [
  "welcome",
  "goal",
  "profile",
  "eligibility",
  "country_recommendation",
  "resume",
]

/** The next catalog stage after the last active one — currently inactive. */
export const STAGE_AFTER_RESUME = "cover_letter"

export interface StageContext {
  profile: Profile
  hasEligibilityCheck: boolean
  hasRecommendation: boolean
  hasResume: boolean
}

export interface StageRule {
  isComplete(ctx: StageContext): boolean
  nextAction(ctx: StageContext): { label: string; href: string }
  blockedReason(ctx: StageContext): string | null
}

/**
 * Mirrors the "profile" branch of the migration's backfill CASE statement
 * (supabase/migrations/20260814000000_journey.sql) — keep the two in sync.
 */
const PROFILE_REQUIRED_FIELDS: (keyof Profile)[] = [
  "full_name",
  "highest_education",
  "years_work_experience",
  "occupation",
  "primary_goal",
]

export const STAGE_RULES: Record<ActiveStageKey, StageRule> = {
  welcome: {
    isComplete: (ctx) => Boolean(ctx.profile.full_name),
    nextAction: () => ({
      label: "Get started",
      href: "/dashboard/onboarding",
    }),
    blockedReason: () => null,
  },
  goal: {
    isComplete: (ctx) => Boolean(ctx.profile.primary_goal),
    nextAction: () => ({
      label: "Tell us your goal",
      href: "/dashboard/onboarding",
    }),
    blockedReason: () => null,
  },
  profile: {
    isComplete: (ctx) =>
      PROFILE_REQUIRED_FIELDS.every((field) => ctx.profile[field] != null),
    nextAction: () => ({
      label: "Complete your profile",
      href: "/dashboard/profile",
    }),
    blockedReason: (ctx) => {
      const missing = PROFILE_REQUIRED_FIELDS.filter(
        (field) => ctx.profile[field] == null
      )
      if (missing.length === 0) return null
      return `Add ${missing.length} more detail${missing.length === 1 ? "" : "s"} to your profile so we can match you accurately.`
    },
  },
  eligibility: {
    isComplete: (ctx) => ctx.hasEligibilityCheck,
    nextAction: () => ({
      label: "Run your eligibility check",
      href: "/dashboard/eligibility",
    }),
    blockedReason: () => null,
  },
  country_recommendation: {
    isComplete: (ctx) => ctx.hasRecommendation,
    nextAction: () => ({
      label: "Get your country recommendations",
      href: "/dashboard/eligibility",
    }),
    blockedReason: () => null,
  },
  resume: {
    isComplete: (ctx) => ctx.hasResume,
    nextAction: () => ({
      label: "Build your resume",
      href: "/dashboard/resume/new",
    }),
    blockedReason: () => null,
  },
}

function isActiveStageKey(key: string): key is ActiveStageKey {
  return key in STAGE_RULES
}

export function isStageComplete(stageKey: string, ctx: StageContext): boolean {
  return isActiveStageKey(stageKey) ? STAGE_RULES[stageKey].isComplete(ctx) : false
}

export function getNextAction(
  stageKey: string,
  ctx: StageContext
): { label: string; href: string } {
  if (!isActiveStageKey(stageKey)) {
    return { label: "Ask your AI coach what's next", href: "/dashboard/chat" }
  }
  return STAGE_RULES[stageKey].nextAction(ctx)
}

export function getBlockedReason(
  stageKey: string,
  ctx: StageContext
): string | null {
  return isActiveStageKey(stageKey) ? STAGE_RULES[stageKey].blockedReason(ctx) : null
}

export function nextStageAfter(stageKey: ActiveStageKey): string {
  const index = ACTIVE_STAGE_ORDER.indexOf(stageKey)
  if (index === -1 || index === ACTIVE_STAGE_ORDER.length - 1) {
    return STAGE_AFTER_RESUME
  }
  return ACTIVE_STAGE_ORDER[index + 1]
}

const PROFILE_COMPLETION_FIELDS: { key: keyof Profile; label: string }[] = [
  { key: "full_name", label: "Full name" },
  { key: "date_of_birth", label: "Date of birth" },
  { key: "nationality", label: "Nationality" },
  { key: "current_country", label: "Current country" },
  { key: "highest_education", label: "Highest education" },
  { key: "field_of_study", label: "Field of study" },
  { key: "years_work_experience", label: "Years of work experience" },
  { key: "occupation", label: "Occupation" },
  { key: "annual_income_usd", label: "Annual income" },
  { key: "liquid_funds_usd", label: "Available funds" },
  { key: "english_proficiency_score", label: "English proficiency score" },
  { key: "marital_status", label: "Marital status" },
  { key: "primary_goal", label: "Primary goal" },
]

export interface ProfileCompletion {
  percent: number
  missingFields: string[]
}

export function calculateProfileCompletion(profile: Profile): ProfileCompletion {
  const missing = PROFILE_COMPLETION_FIELDS.filter(
    (field) => profile[field.key] == null
  )
  const percent = Math.round(
    ((PROFILE_COMPLETION_FIELDS.length - missing.length) /
      PROFILE_COMPLETION_FIELDS.length) *
      100
  )
  return {
    percent,
    missingFields: missing.slice(0, 3).map((field) => field.label),
  }
}

export interface ActivityItem {
  id: string
  label: string
  date: string
  href: string
}

export function buildRecentActivity(input: {
  journeyProgress: { stageKey: string; completedAt: string; label: string }[]
  eligibilityChecks: { id: string; createdAt: string }[]
  recommendationRuns: { id: string; createdAt: string }[]
  resumes: { id: string; createdAt: string; title: string }[]
  roadmapUpdates: { id: string; updatedAt: string; title: string }[]
  chatConversations: { id: string; updatedAt: string; title: string }[]
}): ActivityItem[] {
  const items: ActivityItem[] = []

  for (const stage of input.journeyProgress) {
    items.push({
      id: `journey-${stage.stageKey}`,
      label: `Completed: ${stage.label}`,
      date: stage.completedAt,
      href: "/dashboard",
    })
  }
  for (const check of input.eligibilityChecks) {
    items.push({
      id: `eligibility-${check.id}`,
      label: "Ran an eligibility check",
      date: check.createdAt,
      href: "/dashboard/eligibility",
    })
  }
  for (const run of input.recommendationRuns) {
    items.push({
      id: `recommendation-${run.id}`,
      label: "Generated country recommendations",
      date: run.createdAt,
      href: "/dashboard/recommendations",
    })
  }
  for (const resume of input.resumes) {
    items.push({
      id: `resume-${resume.id}`,
      label: `Saved resume: ${resume.title}`,
      date: resume.createdAt,
      href: `/dashboard/resume/${resume.id}`,
    })
  }
  for (const roadmap of input.roadmapUpdates) {
    items.push({
      id: `roadmap-${roadmap.id}`,
      label: `Updated roadmap: ${roadmap.title}`,
      date: roadmap.updatedAt,
      href: `/dashboard/roadmap/${roadmap.id}`,
    })
  }
  for (const conversation of input.chatConversations) {
    items.push({
      id: `chat-${conversation.id}`,
      label: `Chatted with your AI coach: ${conversation.title}`,
      date: conversation.updatedAt,
      href: `/dashboard/chat?c=${conversation.id}`,
    })
  }

  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
}
```

- [ ] **Step 2: Write a throwaway smoke-test script**

Create `scripts/_smoke_journey.ts` (temporary, deleted in Step 4):

```ts
import assert from "node:assert"
import {
  isStageComplete,
  getBlockedReason,
  nextStageAfter,
  calculateProfileCompletion,
  buildRecentActivity,
  type StageContext,
} from "../lib/journey"
import type { Database } from "../types/database"

type Profile = Database["public"]["Tables"]["profiles"]["Row"]

const BASE_PROFILE: Profile = {
  id: "u1",
  full_name: null,
  date_of_birth: null,
  nationality: null,
  current_country: null,
  highest_education: null,
  field_of_study: null,
  years_work_experience: null,
  occupation: null,
  annual_income_usd: null,
  liquid_funds_usd: null,
  english_proficiency_score: null,
  marital_status: null,
  dependents_count: 0,
  primary_goal: null,
  journey_stage: "profile",
  journey_completed_at: {},
  target_country_id: null,
  created_at: "",
  updated_at: "",
}

const ctx: StageContext = {
  profile: BASE_PROFILE,
  hasEligibilityCheck: false,
  hasRecommendation: false,
  hasResume: false,
}

// Incomplete profile: 'profile' stage is not complete, and blockedReason
// names how many fields are missing.
assert.strictEqual(isStageComplete("profile", ctx), false)
const reason = getBlockedReason("profile", ctx)
assert.ok(reason?.includes("5 more details"), `got: ${reason}`)

// Fill every required field: now complete, no blocker.
const completeProfile: Profile = {
  ...BASE_PROFILE,
  full_name: "Ahmed",
  highest_education: "bachelors",
  years_work_experience: 3,
  occupation: "Developer",
  primary_goal: "work",
}
const completeCtx: StageContext = { ...ctx, profile: completeProfile }
assert.strictEqual(isStageComplete("profile", completeCtx), true)
assert.strictEqual(getBlockedReason("profile", completeCtx), null)

// Stage ordering.
assert.strictEqual(nextStageAfter("welcome"), "goal")
assert.strictEqual(nextStageAfter("resume"), "cover_letter")

// Unknown/inactive stage key never throws, isComplete = false.
assert.strictEqual(isStageComplete("cover_letter", ctx), false)

// Profile completion percent: only full_name set out of 13 tracked fields.
const partial = calculateProfileCompletion({
  ...BASE_PROFILE,
  full_name: "Ahmed",
})
assert.strictEqual(partial.percent, Math.round((1 / 13) * 100))
assert.strictEqual(partial.missingFields.length, 3)

// Recent activity: sorted newest-first, capped at 5, across all sources.
const activity = buildRecentActivity({
  journeyProgress: [
    { stageKey: "welcome", completedAt: "2026-01-01T00:00:00Z", label: "Welcome" },
  ],
  eligibilityChecks: [{ id: "e1", createdAt: "2026-01-05T00:00:00Z" }],
  recommendationRuns: [{ id: "r1", createdAt: "2026-01-04T00:00:00Z" }],
  resumes: [{ id: "res1", createdAt: "2026-01-03T00:00:00Z", title: "My Resume" }],
  roadmapUpdates: [{ id: "road1", updatedAt: "2026-01-02T00:00:00Z", title: "Plan" }],
  chatConversations: [{ id: "c1", updatedAt: "2026-01-06T00:00:00Z", title: "Chat" }],
})
assert.strictEqual(activity.length, 5) // 6 sources pushed, capped at 5
assert.strictEqual(activity[0].id, "chat-c1")
assert.strictEqual(activity[activity.length - 1].id, "roadmap-road1")

console.log("SUCCESS: all lib/journey.ts assertions passed")
```

- [ ] **Step 3: Run it and confirm it passes**

Run: `npx tsx scripts/_smoke_journey.ts`
Expected: `SUCCESS: all lib/journey.ts assertions passed` with no assertion errors.

- [ ] **Step 4: Delete the throwaway script**

```bash
rm scripts/_smoke_journey.ts
```

- [ ] **Step 5: Commit**

```bash
git add lib/journey.ts
git commit -m "feat: add pure journey stage-rules, profile completion, and activity aggregation"
```

---

### Task 4: `lib/journey-advance.ts` — the stage-advancement write helper

**Files:**
- Create: `lib/journey-advance.ts`

**Interfaces:**
- Consumes: `ActiveStageKey` (Task 3), `Database` (Task 2).
- Produces (used by Tasks 5, 6, 7, 8):
  - `function advanceJourneyStage(supabase: SupabaseClient<Database>, params: { userId: string; currentStage: string; completedStageKey: ActiveStageKey; nextStageKey: string }): Promise<void>`

This function does Supabase I/O and can't be smoke-tested offline (no local Supabase instance in this project's toolchain). It's verified indirectly through the manual dev-server flows in Tasks 5-8 and the end-to-end pass in Task 16.

- [ ] **Step 1: Write `lib/journey-advance.ts`**

```ts
import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/types/database"
import type { ActiveStageKey } from "@/lib/journey"

/**
 * Records a stage as completed for a user and, if they were still on that
 * stage, advances profiles.journey_stage to the next one. Safe to call
 * repeatedly for the same stage (the unique constraint on
 * user_journey_progress makes the insert a no-op on repeat calls), and
 * never regresses a user who has already moved past completedStageKey.
 */
export async function advanceJourneyStage(
  supabase: SupabaseClient<Database>,
  params: {
    userId: string
    currentStage: string
    completedStageKey: ActiveStageKey
    nextStageKey: string
  }
): Promise<void> {
  const { userId, currentStage, completedStageKey, nextStageKey } = params

  const { error: progressError } = await supabase
    .from("user_journey_progress")
    .upsert(
      { user_id: userId, stage_key: completedStageKey },
      { onConflict: "user_id,stage_key", ignoreDuplicates: true }
    )

  if (progressError) {
    console.error("advanceJourneyStage: failed to record progress", progressError)
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("journey_completed_at")
    .eq("id", userId)
    .single()

  const completedAt = {
    ...((profile?.journey_completed_at as Record<string, string>) ?? {}),
    [completedStageKey]: new Date().toISOString(),
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({
      journey_completed_at: completedAt,
      ...(currentStage === completedStageKey
        ? { journey_stage: nextStageKey }
        : {}),
    })
    .eq("id", userId)

  if (updateError) {
    console.error("advanceJourneyStage: failed to update profile", updateError)
  }
}
```

- [ ] **Step 2: Verify with tsc**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add lib/journey-advance.ts
git commit -m "feat: add advanceJourneyStage write helper"
```

---

### Task 5: Onboarding flow (`onboarding-form.tsx` + `/dashboard/onboarding`)

**Files:**
- Create: `components/dashboard/onboarding-form.tsx`
- Create: `app/dashboard/onboarding/page.tsx`

**Interfaces:**
- Consumes: `advanceJourneyStage` (Task 4), `Database["public"]["Tables"]["countries"]["Row"]` subset, `ImmigrationGoal` (from `types/database.ts`, already exported).
- Produces: `OnboardingForm` component with props `{ fullName: string; primaryGoal: ImmigrationGoal | ""; targetCountryId: string; countries: { id: string; name: string; flag_emoji: string }[] }`; route `/dashboard/onboarding`.

- [ ] **Step 1: Write `components/dashboard/onboarding-form.tsx`**

```tsx
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { createClient } from "@/lib/supabase/client"
import { advanceJourneyStage } from "@/lib/journey-advance"
import type { ImmigrationGoal } from "@/types/database"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"

const GOALS: { value: ImmigrationGoal; label: string }[] = [
  { value: "work", label: "Work abroad" },
  { value: "study", label: "Study abroad" },
  { value: "business", label: "Start a business" },
  { value: "permanent_residency", label: "Permanent residency" },
  { value: "family", label: "Join family" },
  { value: "exploring", label: "Still exploring" },
]

export interface OnboardingCountryOption {
  id: string
  name: string
  flag_emoji: string
}

export function OnboardingForm({
  fullName,
  primaryGoal,
  targetCountryId,
  countries,
}: {
  fullName: string
  primaryGoal: ImmigrationGoal | ""
  targetCountryId: string
  countries: OnboardingCountryOption[]
}) {
  const router = useRouter()
  const [name, setName] = useState(fullName)
  const [goal, setGoal] = useState<ImmigrationGoal | "">(primaryGoal)
  const [countryId, setCountryId] = useState(targetCountryId)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!name.trim() || !goal || !countryId) {
      setError("Please fill in your name, goal, and target country.")
      return
    }

    setIsSaving(true)
    setError(null)

    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setError("Your session expired. Please log in again.")
      setIsSaving(false)
      return
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        full_name: name.trim(),
        primary_goal: goal,
        target_country_id: countryId,
      })
      .eq("id", user.id)

    if (updateError) {
      setError(updateError.message)
      setIsSaving(false)
      return
    }

    await advanceJourneyStage(supabase, {
      userId: user.id,
      currentStage: "welcome",
      completedStageKey: "welcome",
      nextStageKey: "goal",
    })
    await advanceJourneyStage(supabase, {
      userId: user.id,
      currentStage: "goal",
      completedStageKey: "goal",
      nextStageKey: "profile",
    })

    router.push("/dashboard")
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="grid gap-2">
        <Label htmlFor="name">What should we call you?</Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your first name is fine"
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="goal">What are you trying to do?</Label>
        <Select
          value={goal || null}
          onValueChange={(value) => setGoal((value as ImmigrationGoal) ?? "")}
        >
          <SelectTrigger id="goal" className="w-full">
            <SelectValue placeholder="Select your goal" />
          </SelectTrigger>
          <SelectContent>
            {GOALS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="country">Where are you hoping to go?</Label>
        <Select
          value={countryId || null}
          onValueChange={(value) => setCountryId(value ?? "")}
        >
          <SelectTrigger id="country" className="w-full">
            <SelectValue placeholder="Select a country" />
          </SelectTrigger>
          <SelectContent>
            {countries.map((country) => (
              <SelectItem key={country.id} value={country.id}>
                {country.flag_emoji} {country.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" disabled={isSaving}>
        {isSaving ? "Saving…" : "Continue to my dashboard"}
      </Button>
    </form>
  )
}
```

- [ ] **Step 2: Write `app/dashboard/onboarding/page.tsx`**

```tsx
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { createClient } from "@/lib/supabase/server"
import { OnboardingForm } from "@/components/dashboard/onboarding-form"

export const metadata: Metadata = {
  title: "Welcome",
}

export default async function OnboardingPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [{ data: profile }, { data: countries }] = await Promise.all([
    supabase
      .from("profiles")
      .select("journey_stage, full_name, primary_goal, target_country_id")
      .eq("id", user!.id)
      .single(),
    supabase
      .from("countries")
      .select("id, name, flag_emoji")
      .eq("is_active", true)
      .order("name"),
  ])

  if (profile && profile.journey_stage !== "welcome" && profile.journey_stage !== "goal") {
    redirect("/dashboard")
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-8">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome to VisaSaathi 👋
        </h1>
        <p className="mt-2 text-muted-foreground">
          Two quick questions so your AI coach can guide you.
        </p>
      </div>

      <OnboardingForm
        fullName={profile?.full_name ?? ""}
        primaryGoal={profile?.primary_goal ?? ""}
        targetCountryId={profile?.target_country_id ?? ""}
        countries={countries ?? []}
      />
    </div>
  )
}
```

- [ ] **Step 3: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Manual dev-server check**

Start the dev server (`npm run dev`), sign in as a user whose `journey_stage` is `'welcome'` (or set one to `'welcome'` manually via SQL for testing), visit `/dashboard/onboarding`, fill in all three fields, submit. Confirm: redirected to `/dashboard` (Task 15 isn't built yet, so this may 404 or show the old page until later tasks land — that's expected at this point in the plan); then re-visit `/dashboard/onboarding` directly and confirm it redirects to `/dashboard` instead of showing the form again (proves `journey_stage` advanced past `'welcome'`).

- [ ] **Step 5: Commit**

```bash
git add components/dashboard/onboarding-form.tsx app/dashboard/onboarding/page.tsx
git commit -m "feat: add candidate onboarding flow (name, goal, target country)"
```

---

### Task 6: Wire the `profile` stage into `profile-form.tsx`, and add target-country editing

**Files:**
- Modify: `components/dashboard/profile-form.tsx`
- Modify: `app/dashboard/profile/page.tsx`

**Interfaces:**
- Consumes: `isStageComplete` (Task 3), `advanceJourneyStage` (Task 4).
- Produces: nothing new consumed elsewhere; closes the loop so completing the profile form advances `journey_stage` from `'profile'` to `'eligibility'`, and lets any user (new or existing) set/change `target_country_id`.

- [ ] **Step 1: Fetch countries and pass them into `ProfileForm`**

In `app/dashboard/profile/page.tsx`, add a `countries` query alongside the existing `profile` query and pass it down:

```tsx
import type { Metadata } from "next"

import { createClient } from "@/lib/supabase/server"
import { ProfileForm } from "@/components/dashboard/profile-form"

export const metadata: Metadata = {
  title: "My Profile",
}

export default async function ProfilePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [{ data: profile }, { data: countries }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user!.id).single(),
    supabase
      .from("countries")
      .select("id, name, flag_emoji")
      .eq("is_active", true)
      .order("name"),
  ])

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My Profile</h1>
        <p className="mt-1 text-muted-foreground">
          This information powers your visa eligibility check and country
          recommendations.
        </p>
      </div>

      <ProfileForm profile={profile} countries={countries ?? []} />
    </div>
  )
}
```

- [ ] **Step 2: Add the `countries`/`target_country_id` field to `ProfileForm`**

In `components/dashboard/profile-form.tsx`:

The `Select`/`SelectContent`/`SelectItem`/`SelectTrigger`/`SelectValue` imports already exist — no import change needed there.

Change the component signature (currently `export function ProfileForm({ profile }: { profile: Profile | null }) {`) to:
```ts
export function ProfileForm({
  profile,
  countries,
}: {
  profile: Profile | null
  countries: { id: string; name: string; flag_emoji: string }[]
}) {
```

Add `target_country_id` to `ProfileFormValues` (after `primary_goal: ImmigrationGoal | ""`):
```ts
  primary_goal: ImmigrationGoal | ""
  target_country_id: string
```

Add it to `toFormValues` (after `primary_goal: profile?.primary_goal ?? "",`):
```ts
    primary_goal: profile?.primary_goal ?? "",
    target_country_id: profile?.target_country_id ?? "",
```

Add a "Target country" field in the "Finances & goals" `Card`, right after the existing `primary_goal` `Select` block (still inside `<CardContent className="grid gap-4 sm:grid-cols-2">`):
```tsx
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="target_country_id">Target country</Label>
            <Select
              value={values.target_country_id || null}
              onValueChange={(value) => update("target_country_id", value ?? "")}
            >
              <SelectTrigger id="target_country_id" className="w-full">
                <SelectValue placeholder="Where are you hoping to go?" />
              </SelectTrigger>
              <SelectContent>
                {countries.map((country) => (
                  <SelectItem key={country.id} value={country.id}>
                    {country.flag_emoji} {country.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
```

Add `target_country_id` to the `.upsert()` payload in `handleSubmit` (after `primary_goal: values.primary_goal || null,`):
```ts
      primary_goal: values.primary_goal || null,
      target_country_id: values.target_country_id || null,
```

- [ ] **Step 3: Advance the `profile` stage on successful save**

Add the imports at the top of `components/dashboard/profile-form.tsx`:
```ts
import { isStageComplete } from "@/lib/journey"
import { advanceJourneyStage } from "@/lib/journey-advance"
```

In `handleSubmit`, right after the `upsertError` check and before `setJustSaved(true)`, insert:
```ts
    if (profile && profile.journey_stage === "profile") {
      const updatedProfile: Profile = {
        ...profile,
        full_name: values.full_name || null,
        date_of_birth: values.date_of_birth || null,
        nationality: values.nationality || null,
        current_country: values.current_country || null,
        highest_education: values.highest_education || null,
        field_of_study: values.field_of_study || null,
        years_work_experience: toNullableNumber(values.years_work_experience),
        occupation: values.occupation || null,
        annual_income_usd: toNullableNumber(values.annual_income_usd),
        liquid_funds_usd: toNullableNumber(values.liquid_funds_usd),
        english_proficiency_score: toNullableNumber(
          values.english_proficiency_score
        ),
        marital_status: values.marital_status || null,
        dependents_count: toNullableNumber(values.dependents_count) ?? 0,
        primary_goal: values.primary_goal || null,
      }

      if (
        isStageComplete("profile", {
          profile: updatedProfile,
          hasEligibilityCheck: false,
          hasRecommendation: false,
          hasResume: false,
        })
      ) {
        await advanceJourneyStage(supabase, {
          userId: user.id,
          currentStage: "profile",
          completedStageKey: "profile",
          nextStageKey: "eligibility",
        })
      }
    }
```

(This reads `profile.journey_stage`, which exists once Task 2's type change lands — `profile` here is the component's `Profile | null` prop, and `app/dashboard/profile/page.tsx` already selects `"*"`, so no query change was needed for this field.)

- [ ] **Step 4: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Manual dev-server check**

With a test user on `journey_stage = 'profile'`, fill in Full name, Highest education, Occupation, Years of work experience, and Primary goal (the five fields `PROFILE_REQUIRED_FIELDS` checks) and save. Query `select journey_stage, journey_completed_at from profiles where id = '<user id>'` — expect `journey_stage = 'eligibility'` and `journey_completed_at` containing a `"profile"` key. Save again with the same complete data — expect no error and `journey_stage` still `'eligibility'` (no regression, no duplicate-key error from the upsert).

- [ ] **Step 6: Commit**

```bash
git add components/dashboard/profile-form.tsx app/dashboard/profile/page.tsx
git commit -m "feat: advance profile journey stage on save, add target country field"
```

---

### Task 7: Wire the `eligibility` and `country_recommendation` stages into `eligibility-checker.tsx`

**Files:**
- Modify: `components/dashboard/eligibility-checker.tsx`

**Interfaces:**
- Consumes: `advanceJourneyStage` (Task 4).
- Produces: nothing new consumed elsewhere; closes the loop so saving a check advances `'eligibility'` -> `'country_recommendation'`, and generating recommendations additionally advances `'country_recommendation'` -> `'resume'`.

- [ ] **Step 1: Update `EMPTY_PROFILE` for the new required columns**

`Profile` now requires `journey_stage: string` and `journey_completed_at: unknown` (Task 2), so the existing `EMPTY_PROFILE` literal (lines 27-45) will fail to typecheck without them. Add:
```ts
const EMPTY_PROFILE: Profile = {
  id: "",
  full_name: null,
  date_of_birth: null,
  nationality: null,
  current_country: null,
  highest_education: null,
  field_of_study: null,
  years_work_experience: null,
  occupation: null,
  annual_income_usd: null,
  liquid_funds_usd: null,
  english_proficiency_score: null,
  marital_status: null,
  dependents_count: 0,
  primary_goal: null,
  journey_stage: "welcome",
  journey_completed_at: {},
  target_country_id: null,
  created_at: "",
  updated_at: "",
}
```

- [ ] **Step 2: Import the advancement helper**

At the top of the file, add:
```ts
import { advanceJourneyStage } from "@/lib/journey-advance"
```

- [ ] **Step 3: Advance `eligibility` -> `country_recommendation` in `handleSave`**

In `handleSave` (currently lines 142-165), inside the `try` block right after `const check = await persistCheck(supabase, user.id)` and its `setSavedChecks` call, insert:
```ts
      if (profile?.journey_stage === "eligibility") {
        await advanceJourneyStage(supabase, {
          userId: user.id,
          currentStage: "eligibility",
          completedStageKey: "eligibility",
          nextStageKey: "country_recommendation",
        })
      }
```

- [ ] **Step 4: Advance both stages in `handleGetRecommendations`**

In `handleGetRecommendations` (currently lines 167-238), track the stage locally since it can advance twice within one call. Right after the `if (!user) {...}` guard, add:
```ts
    let stage = profile?.journey_stage ?? "welcome"
```

Right after `const check = await persistCheck(supabase, user.id)` / `setSavedChecks(...)` inside the `try` block, add:
```ts
      if (stage === "eligibility") {
        await advanceJourneyStage(supabase, {
          userId: user.id,
          currentStage: "eligibility",
          completedStageKey: "eligibility",
          nextStageKey: "country_recommendation",
        })
        stage = "country_recommendation"
      }
```

Right after the `if (recommendationsError) throw new Error(recommendationsError.message)` line and before `router.push(...)`, add:
```ts
      if (stage === "country_recommendation") {
        await advanceJourneyStage(supabase, {
          userId: user.id,
          currentStage: "country_recommendation",
          completedStageKey: "country_recommendation",
          nextStageKey: "resume",
        })
      }
```

- [ ] **Step 5: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Manual dev-server check**

With a test user on `journey_stage = 'eligibility'`: click "Save this check" — expect `journey_stage` becomes `'country_recommendation'`. Reset to `'eligibility'` via SQL, then click "Get country recommendations" instead — expect `journey_stage` becomes `'resume'` directly (both advances happened in one call), and `journey_completed_at` contains both `"eligibility"` and `"country_recommendation"` keys.

- [ ] **Step 7: Commit**

```bash
git add components/dashboard/eligibility-checker.tsx
git commit -m "feat: advance eligibility and country_recommendation journey stages"
```

---

### Task 8: Wire the `resume` stage into `new-resume-form.tsx`

**Files:**
- Modify: `components/dashboard/new-resume-form.tsx`
- Modify: `app/dashboard/resume/new/page.tsx`

**Interfaces:**
- Consumes: `advanceJourneyStage` (Task 4).
- Produces: nothing new consumed elsewhere; closes the loop so creating a resume advances `'resume'` -> `'cover_letter'` (inactive — the dashboard treats this as "all V1 stages complete").

- [ ] **Step 1: Pass `journey_stage` from the resume/new route**

In `app/dashboard/resume/new/page.tsx`, change the profile select and prop passed to `NewResumeForm`:
```tsx
    supabase
      .from("profiles")
      .select("full_name, journey_stage")
      .eq("id", user!.id)
      .single(),
```
and in the returned JSX:
```tsx
      <NewResumeForm
        fullName={profile?.full_name ?? ""}
        userEmail={user!.email ?? ""}
        journeyStage={profile?.journey_stage ?? "welcome"}
        preselectedId={preselectedId}
        recommendations={sortedRecommendations.map((r) => ({
          id: r.id,
          countryName: r.countries?.name ?? "Unknown country",
          countryFlag: r.countries?.flag_emoji ?? "🌍",
          pathwayName: r.visa_pathways?.name ?? "Unknown pathway",
          matchScore: r.match_score,
        }))}
      />
```

- [ ] **Step 2: Accept the prop and advance the stage in `new-resume-form.tsx`**

Add the import:
```ts
import { advanceJourneyStage } from "@/lib/journey-advance"
```

Change the component signature (currently starts `export function NewResumeForm({ fullName, userEmail, recommendations, preselectedId }: {...`) to add `journeyStage`:
```ts
export function NewResumeForm({
  fullName,
  userEmail,
  journeyStage,
  recommendations,
  preselectedId,
}: {
  fullName: string
  userEmail: string
  journeyStage: string
  recommendations: RecommendationOption[]
  preselectedId?: string
}) {
```

In `handleCreate`, right after the `if (insertError || !data) {...}` guard and before `router.push(...)`, add:
```ts
    if (journeyStage === "resume") {
      await advanceJourneyStage(supabase, {
        userId: user.id,
        currentStage: "resume",
        completedStageKey: "resume",
        nextStageKey: "cover_letter",
      })
    }
```

- [ ] **Step 3: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Manual dev-server check**

With a test user on `journey_stage = 'resume'`, create a resume via `/dashboard/resume/new`. Query the profile — expect `journey_stage = 'cover_letter'` and `journey_completed_at` containing a `"resume"` key.

- [ ] **Step 5: Commit**

```bash
git add components/dashboard/new-resume-form.tsx app/dashboard/resume/new/page.tsx
git commit -m "feat: advance resume journey stage on resume creation"
```

---

### Task 9: `journey-coach-greeting.tsx`

**Files:**
- Create: `components/dashboard/journey-coach-greeting.tsx`

**Interfaces:**
- Consumes: nothing beyond existing `components/ui/*`.
- Produces: `JourneyCoachGreeting` component with props `{ name: string; message: string }`, used by Task 15.

- [ ] **Step 1: Write the component**

```tsx
import Link from "next/link"
import { ArrowRightIcon, SparklesIcon } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export function JourneyCoachGreeting({
  name,
  message,
}: {
  name: string
  message: string
}) {
  return (
    <Card className="bg-muted/30">
      <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <SparklesIcon className="size-4" />
          </span>
          <p className="text-sm">
            <span className="font-medium">Hi {name} 👋</span> {message}
          </p>
        </div>
        <Button
          variant="outline"
          className="shrink-0"
          render={<Link href="/dashboard/chat" />}
        >
          Ask your coach
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 2: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors (this component isn't imported anywhere yet, so also confirm no "unused export" lint rule fires — this repo's ESLint config doesn't flag unused exports, only unused local variables, so this should be clean).

- [ ] **Step 3: Commit**

```bash
git add components/dashboard/journey-coach-greeting.tsx
git commit -m "feat: add journey coach greeting component"
```

---

### Task 10: `journey-progress.tsx`

**Files:**
- Create: `components/dashboard/journey-progress.tsx`

**Interfaces:**
- Consumes: `Progress` from `components/ui/progress.tsx` (existing, `value` prop 0-100).
- Produces: `JourneyProgress` component with props `{ stages: { key: string; short_label: string }[]; currentKey: string; completedKeys: string[] }`, used by Task 15.

- [ ] **Step 1: Write the component**

```tsx
import { CheckIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Progress } from "@/components/ui/progress"

export interface JourneyStageSummary {
  key: string
  short_label: string
}

export function JourneyProgress({
  stages,
  currentKey,
  completedKeys,
}: {
  stages: JourneyStageSummary[]
  currentKey: string
  completedKeys: string[]
}) {
  const currentIndex = stages.findIndex((stage) => stage.key === currentKey)
  const stepNumber = currentIndex === -1 ? stages.length : currentIndex + 1
  const percent =
    stages.length === 0 ? 100 : Math.round((stepNumber / stages.length) * 100)
  const currentLabel = stages[currentIndex]?.short_label ?? "All caught up"

  return (
    <div>
      <div className="sm:hidden">
        <p className="text-sm font-medium">
          Step {stepNumber} of {stages.length} · {currentLabel}
        </p>
        <Progress
          value={percent}
          className="mt-2"
          aria-label="Journey progress"
        />
      </div>

      <ol role="list" className="hidden items-center gap-1 sm:flex">
        {stages.map((stage, index) => {
          const isComplete = completedKeys.includes(stage.key)
          const isCurrent = stage.key === currentKey

          return (
            <li
              key={stage.key}
              aria-current={isCurrent ? "step" : undefined}
              className="flex flex-1 items-center gap-1 last:flex-none"
            >
              <div className="flex flex-col items-center gap-1">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium",
                    isComplete && "bg-primary text-primary-foreground",
                    isCurrent &&
                      !isComplete &&
                      "bg-primary/15 text-primary ring-2 ring-primary",
                    !isComplete && !isCurrent && "bg-muted text-muted-foreground"
                  )}
                >
                  {isComplete ? <CheckIcon className="size-3.5" /> : index + 1}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "text-[11px] text-muted-foreground",
                    isCurrent && "font-medium text-foreground"
                  )}
                >
                  {stage.short_label}
                </span>
                <span className="sr-only">
                  {`Step ${index + 1} of ${stages.length}: ${stage.short_label}, ${
                    isComplete
                      ? "completed"
                      : isCurrent
                        ? "in progress"
                        : "upcoming"
                  }`}
                </span>
              </div>
              {index < stages.length - 1 && (
                <div
                  aria-hidden
                  className={cn(
                    "h-px flex-1",
                    isComplete ? "bg-primary" : "bg-border"
                  )}
                />
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
```

- [ ] **Step 2: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/dashboard/journey-progress.tsx
git commit -m "feat: add journey progress stepper component"
```

---

### Task 11: `next-step-card.tsx`

**Files:**
- Create: `components/dashboard/next-step-card.tsx`

**Interfaces:**
- Consumes: existing `components/ui/{card,button}.tsx`.
- Produces: `NextStepCard` component with props `{ stageLabel: string; actionLabel: string; actionHref: string; blockedReason: string | null }`, used by Task 15.

- [ ] **Step 1: Write the component**

```tsx
import Link from "next/link"
import { ArrowRightIcon, InfoIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"

export function NextStepCard({
  stageLabel,
  actionLabel,
  actionHref,
  blockedReason,
}: {
  stageLabel: string
  actionLabel: string
  actionHref: string
  blockedReason: string | null
}) {
  return (
    <Card className="ring-primary/20 bg-primary/5">
      <CardHeader>
        <CardTitle className="text-base">Your next step</CardTitle>
        <CardDescription>{stageLabel}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {blockedReason && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <InfoIcon className="mt-0.5 size-4 shrink-0" />
            {blockedReason}
          </p>
        )}
        <Button
          size="lg"
          className="w-full sm:w-auto"
          render={<Link href={actionHref} />}
        >
          {actionLabel}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 2: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/dashboard/next-step-card.tsx
git commit -m "feat: add next-step card component"
```

---

### Task 12: `journey-summary-card.tsx`

**Files:**
- Create: `components/dashboard/journey-summary-card.tsx`

**Interfaces:**
- Consumes: `Progress`, `ProgressLabel`, `ProgressValue` from `components/ui/progress.tsx`.
- Produces: `JourneySummaryCard` component with props `{ goalLabel: string | null; targetCountryName: string | null; targetCountryFlag: string | null; profileCompletionPercent: number; missingFields: string[] }`, used by Task 15.

- [ ] **Step 1: Write the component**

```tsx
import { Card, CardContent } from "@/components/ui/card"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"

export function JourneySummaryCard({
  goalLabel,
  targetCountryName,
  targetCountryFlag,
  profileCompletionPercent,
  missingFields,
}: {
  goalLabel: string | null
  targetCountryName: string | null
  targetCountryFlag: string | null
  profileCompletionPercent: number
  missingFields: string[]
}) {
  return (
    <Card>
      <CardContent className="grid gap-6 pt-6 sm:grid-cols-2">
        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            Your goal
          </h3>
          <p className="mt-1 text-sm font-medium">
            {targetCountryFlag ?? "🌍"} {targetCountryName ?? "Not set yet"}
          </p>
          <p className="text-sm text-muted-foreground">
            {goalLabel ?? "Goal not set yet"}
          </p>
        </div>
        <div>
          <Progress value={profileCompletionPercent}>
            <div className="flex items-center justify-between">
              <ProgressLabel className="text-xs font-medium text-muted-foreground">
                Profile completion
              </ProgressLabel>
              <ProgressValue />
            </div>
          </Progress>
          {missingFields.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              Still missing: {missingFields.join(", ")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 2: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/dashboard/journey-summary-card.tsx
git commit -m "feat: add journey goal/profile-completion summary card"
```

---

### Task 13: `resume-status-row.tsx`

**Files:**
- Create: `components/dashboard/resume-status-row.tsx`

**Interfaces:**
- Consumes: existing `components/ui/{card,button}.tsx`.
- Produces: `ResumeStatusRow` component with props `{ resumeCount: number }`, used by Task 15.

- [ ] **Step 1: Write the component**

```tsx
import Link from "next/link"
import { ArrowRightIcon, FileTextIcon } from "lucide-react"

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export function ResumeStatusRow({ resumeCount }: { resumeCount: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resume</CardTitle>
        <CardDescription>
          {resumeCount
            ? `${resumeCount} saved resume${resumeCount === 1 ? "" : "s"}`
            : "Build a resume tailored to your target country"}
        </CardDescription>
      </CardHeader>
      <CardFooter className="justify-end border-t-0 bg-transparent p-0 pt-2">
        <Button
          variant={resumeCount ? "outline" : "default"}
          render={
            <Link
              href={resumeCount ? "/dashboard/resume" : "/dashboard/resume/new"}
            />
          }
        >
          {resumeCount ? "View resumes" : "Build resume"}
          {resumeCount ? (
            <ArrowRightIcon data-icon="inline-end" />
          ) : (
            <FileTextIcon data-icon="inline-end" />
          )}
        </Button>
      </CardFooter>
    </Card>
  )
}
```

- [ ] **Step 2: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/dashboard/resume-status-row.tsx
git commit -m "feat: add resume status row component"
```

---

### Task 14: `recent-activity-list.tsx`

**Files:**
- Create: `components/dashboard/recent-activity-list.tsx`

**Interfaces:**
- Consumes: `ActivityItem` type (Task 3).
- Produces: `RecentActivityList` component with props `{ items: ActivityItem[] }`, used by Task 15.

- [ ] **Step 1: Write the component**

```tsx
import Link from "next/link"

import type { ActivityItem } from "@/lib/journey"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" })
}

export function RecentActivityList({ items }: { items: ActivityItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recent activity</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing yet — once you complete a step, it&apos;ll show up here.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <Link
                  href={item.href}
                  className="truncate text-foreground hover:underline"
                >
                  {item.label}
                </Link>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDate(item.date)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
```

- [ ] **Step 2: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/dashboard/recent-activity-list.tsx
git commit -m "feat: add recent activity list component"
```

---

### Task 15: Rewrite `app/dashboard/page.tsx`

**Files:**
- Modify: `app/dashboard/page.tsx` (full rewrite)

**Interfaces:**
- Consumes: `getNextAction`, `getBlockedReason`, `buildRecentActivity`, `calculateProfileCompletion`, `StageContext` (Task 3); `JourneyCoachGreeting` (Task 9), `JourneyProgress` (Task 10), `NextStepCard` (Task 11), `JourneySummaryCard` (Task 12), `ResumeStatusRow` (Task 13), `RecentActivityList` (Task 14).
- Produces: the finished `/dashboard` route. This is the task that resolves the layout-redirect deviation noted in Global Constraints — the "redirect to onboarding" check lives here, not in `app/dashboard/layout.tsx`.

- [ ] **Step 1: Write `app/dashboard/page.tsx`**

```tsx
import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { createClient } from "@/lib/supabase/server"
import {
  getNextAction,
  getBlockedReason,
  buildRecentActivity,
  calculateProfileCompletion,
} from "@/lib/journey"
import type { StageContext } from "@/lib/journey"
import type { Database } from "@/types/database"
import { JourneyCoachGreeting } from "@/components/dashboard/journey-coach-greeting"
import { JourneyProgress } from "@/components/dashboard/journey-progress"
import { NextStepCard } from "@/components/dashboard/next-step-card"
import { JourneySummaryCard } from "@/components/dashboard/journey-summary-card"
import { ResumeStatusRow } from "@/components/dashboard/resume-status-row"
import { RecentActivityList } from "@/components/dashboard/recent-activity-list"

export const metadata: Metadata = {
  title: "Dashboard",
}

type Profile = Database["public"]["Tables"]["profiles"]["Row"]

interface ProfileWithTargetCountry extends Profile {
  target_country: { name: string; flag_emoji: string } | null
}

const GOAL_LABELS: Record<string, string> = {
  work: "Work abroad",
  study: "Study abroad",
  business: "Start a business",
  permanent_residency: "Permanent residency",
  family: "Join family",
  exploring: "Still exploring",
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: profileRow } = await supabase
    .from("profiles")
    .select(
      "*, target_country:countries!profiles_target_country_id_fkey(name, flag_emoji)"
    )
    .eq("id", user!.id)
    .single()

  const profile = profileRow as ProfileWithTargetCountry | null

  if (!profile || profile.journey_stage === "welcome") {
    redirect("/dashboard/onboarding")
  }

  const [
    { data: activeStages },
    { count: eligibilityCount },
    { count: recommendationCount },
    { count: resumeCount },
    { data: journeyProgress },
    { data: recentEligibilityChecks },
    { data: recentRecommendationRuns },
    { data: recentResumes },
    { data: recentRoadmaps },
    { data: recentConversations },
  ] = await Promise.all([
    supabase
      .from("journey_stages")
      .select("key, label, short_label")
      .eq("is_active", true)
      .order("sort_order"),
    supabase
      .from("eligibility_checks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user!.id),
    supabase
      .from("recommendation_runs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user!.id),
    supabase
      .from("resumes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user!.id),
    supabase
      .from("user_journey_progress")
      .select("stage_key, completed_at")
      .eq("user_id", user!.id),
    supabase
      .from("eligibility_checks")
      .select("id, created_at")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("recommendation_runs")
      .select("id, created_at")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("resumes")
      .select("id, title, created_at")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("career_roadmaps")
      .select("id, title, updated_at")
      .eq("user_id", user!.id)
      .order("updated_at", { ascending: false })
      .limit(5),
    supabase
      .from("chat_conversations")
      .select("id, title, updated_at")
      .eq("user_id", user!.id)
      .order("updated_at", { ascending: false })
      .limit(5),
  ])

  const stageLabelByKey = new Map(
    (activeStages ?? []).map((stage) => [stage.key, stage.label])
  )

  const stageContext: StageContext = {
    profile,
    hasEligibilityCheck: (eligibilityCount ?? 0) > 0,
    hasRecommendation: (recommendationCount ?? 0) > 0,
    hasResume: (resumeCount ?? 0) > 0,
  }

  const nextAction = getNextAction(profile.journey_stage, stageContext)
  const blockedReason = getBlockedReason(profile.journey_stage, stageContext)
  const isAllCaughtUp = !stageLabelByKey.has(profile.journey_stage)
  const currentStageLabel =
    stageLabelByKey.get(profile.journey_stage) ?? "All caught up"
  const completedKeys = Object.keys(
    (profile.journey_completed_at as Record<string, string>) ?? {}
  )

  const firstName = (
    profile.full_name ?? user?.email?.split("@")[0] ?? "there"
  ).split(" ")[0]

  const greetingMessage = isAllCaughtUp
    ? "You've completed every step we support today — ask me anything in the meantime, or check back soon for what's next."
    : `You're working on ${currentStageLabel.toLowerCase()} — ${nextAction.label.toLowerCase()} to keep moving toward ${profile.target_country?.name ?? "your goal"}.`

  const profileCompletion = calculateProfileCompletion(profile)

  const activityItems = buildRecentActivity({
    journeyProgress: (journeyProgress ?? []).map((row) => ({
      stageKey: row.stage_key,
      completedAt: row.completed_at,
      label: stageLabelByKey.get(row.stage_key) ?? row.stage_key,
    })),
    eligibilityChecks: (recentEligibilityChecks ?? []).map((row) => ({
      id: row.id,
      createdAt: row.created_at,
    })),
    recommendationRuns: (recentRecommendationRuns ?? []).map((row) => ({
      id: row.id,
      createdAt: row.created_at,
    })),
    resumes: (recentResumes ?? []).map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      title: row.title,
    })),
    roadmapUpdates: (recentRoadmaps ?? []).map((row) => ({
      id: row.id,
      updatedAt: row.updated_at,
      title: row.title,
    })),
    chatConversations: (recentConversations ?? []).map((row) => ({
      id: row.id,
      updatedAt: row.updated_at,
      title: row.title,
    })),
  })

  return (
    <div className="flex flex-col gap-6">
      <JourneyCoachGreeting name={firstName} message={greetingMessage} />

      <JourneyProgress
        stages={activeStages ?? []}
        currentKey={profile.journey_stage}
        completedKeys={completedKeys}
      />

      <NextStepCard
        stageLabel={currentStageLabel}
        actionLabel={nextAction.label}
        actionHref={nextAction.href}
        blockedReason={blockedReason}
      />

      <JourneySummaryCard
        goalLabel={profile.primary_goal ? GOAL_LABELS[profile.primary_goal] : null}
        targetCountryName={profile.target_country?.name ?? null}
        targetCountryFlag={profile.target_country?.flag_emoji ?? null}
        profileCompletionPercent={profileCompletion.percent}
        missingFields={profileCompletion.missingFields}
      />

      <ResumeStatusRow resumeCount={resumeCount ?? 0} />

      <RecentActivityList items={activityItems} />
    </div>
  )
}
```

- [ ] **Step 2: Verify with lint and tsc**

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add app/dashboard/page.tsx
git commit -m "feat: rewrite /dashboard as the journey-centric candidate dashboard"
```

---

### Task 16: End-to-end verification

**Files:** none (verification only).

**Interfaces:** none.

- [ ] **Step 1: Full static verification**

Run in order, fixing anything that fails before moving on:
```bash
npm run lint
npx tsc --noEmit
npm run build
```
Expected: all three succeed with no errors. If a dev server is still running and `npm run build` fails with a Windows file-lock error on `.next`, stop the dev server first, then retry.

- [ ] **Step 2: RLS cross-user check**

Using two different authenticated test sessions (two different browser profiles or two Supabase test users), confirm User B cannot read User A's `journey_stage`/`journey_completed_at`/`target_country_id` (via `profiles` RLS, already in place) and cannot read User A's `user_journey_progress` rows:
```sql
-- run as User B's session (e.g. via the Supabase client with User B's JWT)
select * from user_journey_progress where user_id = '<user A id>';
```
Expected: zero rows returned (RLS blocks it), not an error.

- [ ] **Step 3: Full manual journey walkthrough**

Using a fresh test user (`journey_stage = 'welcome'` from signup):
1. Visit `/dashboard` — confirm redirect to `/dashboard/onboarding`.
2. Complete onboarding (name, goal, target country) — confirm redirect to `/dashboard`, which now renders: greeting mentioning the name, progress stepper at "Step 3 of 6 · Profile", Next Step card pointing at `/dashboard/profile`, goal/profile summary showing the chosen country and 0%-ish profile completion, resume status "not started," recent activity showing "Completed: Welcome" and "Completed: Your Goal."
3. Fill in the profile form's five required fields and save — confirm the dashboard now shows "Step 4 of 6 · Eligibility Check" and Next Step points at `/dashboard/eligibility`.
4. Run an eligibility check (Save this check) — confirm "Step 5 of 6 · Country Match."
5. From a fresh eligibility check, click "Get country recommendations" instead — confirm it jumps straight to "Step 6 of 6 · Resume."
6. Create a resume — confirm the dashboard now shows the "all caught up" greeting and Next Step state.
7. At each step, confirm the progress stepper's completed dots show checkmarks and the mobile view (resize below 640px) collapses to the "Step X of 6" text form.

- [ ] **Step 4: Confirm no regressions on unmodified routes**

Visit `/dashboard/eligibility`, `/dashboard/recommendations`, `/dashboard/resume`, `/dashboard/roadmap`, `/dashboard/chat`, and the top nav (`components/dashboard/dashboard-nav.tsx`, unmodified). Confirm all still load and function as before this feature.

- [ ] **Step 5: Final commit (if Step 1's fixes produced any changes)**

```bash
git add -A
git commit -m "chore: fix lint/type issues found during candidate dashboard verification"
```
(Skip this step if Step 1 passed clean on the first try with no fixes needed.)

---

## Self-Review Notes

- **Spec coverage:** Section 3 (data model) → Task 1-2. Section 3.3 (`lib/journey.ts`) → Task 3-4. Section 4.1 (routes) → Tasks 5, 15. Section 4.2 (components) → Tasks 9-14. Section 4.3 (composition/single-column) → Task 15. Section 5 (user flow, incl. the "all caught up" resolution) → Tasks 5, 15, verified in Task 16 Step 3. Section 6 (responsive/accessibility) → Task 10 (stepper `aria-current`, `sr-only`, mobile collapse), verified in Task 16 Step 3.7. Section 7 (empty states) → Task 14 (empty activity), Task 12/13 ("not set yet"/"not started" fallbacks). Section 8 (security/privacy) → Task 1's RLS policies, verified in Task 16 Step 2. Section 9 (extension points) → satisfied structurally by Tasks 3-4 (stage rules keyed by catalog `key`, generic components in Tasks 9-14) — no task needed to "implement" an extension point, since the point is that none of these tasks hardcode anything a future stage would need to change. Section 10 (acceptance criteria) → covered 1:1 by Task 16.
- **Placeholder scan:** no TBD/TODO; every step has literal, complete code; no "similar to Task N" references — each call site's exact diff is written out in full even where the pattern repeats (Tasks 6-8).
- **Type consistency check:** `ActiveStageKey` (Task 3) is used identically in Tasks 5-8's `advanceJourneyStage` calls. `StageContext`'s three boolean fields (`hasEligibilityCheck`, `hasRecommendation`, `hasResume`) match between Task 3's definition and Task 15's construction. `ActivityItem`/`buildRecentActivity`'s input shape matches exactly between Task 3's definition and Task 15's call site (all six arrays, same field names: `stageKey`/`completedAt`/`label`, `createdAt`, `updatedAt`, `title`). `ProfileCompletion.percent`/`.missingFields` match between Task 3 and Task 15's `JourneySummaryCard` props. Confirmed `profile.journey_stage` is read as non-nullable `string` everywhere (Task 2 makes the column `not null`), so no task carries a stray `?? "welcome"` fallback except where a value could genuinely be a fresh, not-yet-fetched row (Task 6's `profile: Profile | null` prop, guarded by `if (profile && ...)`).
