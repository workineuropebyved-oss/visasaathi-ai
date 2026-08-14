# Candidate Dashboard (V1: Journey Foundation)

**Status:** Draft, awaiting review
**Date:** 2026-08-14
**Author:** Claude (with vedprakash)

## 1. Overview & goals

VisaSaathi's `/dashboard` today is a flat grid of independent feature cards (Eligibility, Recommendations, Resumes, Roadmap, AI Chat), each checking its own existence in isolation. There is no concept anywhere in the app of "where is this candidate in their journey," "what should they do next," or "what's blocking them" — the three questions the candidate should always be able to answer, per the product philosophy driving this redesign.

This spec introduces a **journey model**: a fixed, product-defined sequence of stages every candidate moves through, independent of (but linked to) the individual features that already exist. V1 implements the first six stages, which already have real backing features (Welcome, Goal, Profile, Eligibility, Country Recommendation, Resume). The remaining twelve stages of the long-term 20-step journey (job discovery through PR pathway) are represented in the data model as inactive placeholders — visible in the schema, invisible in the UI — so they can be turned on one at a time as their features are built, without redesigning the dashboard.

Non-goals for this spec: implementing any stage past Resume, building an embedded live-chat widget on the dashboard (the existing `/dashboard/chat` page remains the one place real conversations happen), building an admin UI for the stage catalog, or changing any existing feature page (`/dashboard/eligibility`, `/recommendations`, `/resume`, `/roadmap`, `/chat`) beyond what's needed to write journey-progress rows.

## 2. Design principles

1. **The stage catalog is data; stage behavior is code.** A DB-driven `journey_stages` table gives editable labels/order/visibility (flip `is_active` when a stage ships) and a real per-user completion audit trail. It does **not** make a stage's actual logic ("is this done," "where does it link") DB-editable — that's inherent to stages being 1:1 with real app features, and lives in one small code module (`lib/journey.ts`), matching how `lib/eligibility.ts` and `lib/recommendations.ts` already keep business logic out of components.
2. **`journey_stage` is explicit, not derived.** It's written by the app (auto-advance on feature completion, or a manual "mark done" affordance for stages with no natural data trigger) rather than computed by inspecting other tables on every page load. This keeps a single source of truth and — concretely — lets a future backend job or webhook advance a user's stage without any UI action existing yet.
3. **Fewer cards over more cards.** The brief's "only 3 things to understand" is a hard constraint on visual complexity, not just information architecture. Where two pieces of information can share one card without losing clarity (goal + profile completion), they do.
4. **Journey stages and the Career Roadmap are different things.** The Roadmap (existing feature: `career_roadmaps`/`roadmap_milestones`) is a user-generated, editable, personalized task list, optionally tailored to one saved recommendation. Journey stages are the product's own fixed backbone — the same ~18 stages for every candidate, not editable by them, representing which phase of the overall product experience they're in. They're complementary, not competing: reaching the `resume` stage doesn't touch the Roadmap, and the Roadmap isn't itself a journey stage. This distinction matters for implementation — don't conflate the two.
5. **Stage order follows actual data dependencies, not narrative order.** The brief lists Country Recommendation (8) before Eligibility (9), and Resume (5-6) before both. The shipped schema disagrees: `recommendation_runs.eligibility_check_id` means a recommendation is generated *from* an eligibility check, and `resumes.recommendation_id` means a resume is optionally tailored *to* a recommendation. This spec orders the catalog by that real dependency (Profile → Eligibility → Country Recommendation → Resume) so the Next Step CTA never points at a stage the candidate can't actually complete yet. This is a deliberate deviation from the brief's raw numbering — flagged here rather than silently changed.
6. **No unnecessary abstraction for a six-stage V1.** No new event-log table for "recent activity" (derived from existing tables' timestamps). No embedded chat. No admin panel.

## 3. Data model

### 3.1 New migration: `journey_stages`, `user_journey_progress`, `profiles` columns

**`journey_stages`** (reference/catalog table, seeded once in the migration, public read — same RLS posture as `countries`):

```
key            text primary key   -- stable code identifier
sort_order     smallint not null unique
label          text not null
short_label    text not null      -- for the compact mobile stepper
description    text not null      -- one-line "what this stage is"
phase          text not null      -- coarse grouping: prepare | match | documents | apply | interview | immigrate | settle
is_active      boolean not null default false
created_at / updated_at
```

Full 18-row seed (the original 20-step brief collapses to 18: "Education and experience" merges into `profile`, since `profile-form.tsx` already captures education/work fields; "Resume upload/review" and "Resume creation" merge into one `resume` stage, since the app only builds resumes, it doesn't parse uploads):

| sort_order | key | label | phase | is_active (V1) |
|---|---|---|---|---|
| 1 | `welcome` | Welcome | prepare | ✅ |
| 2 | `goal` | Your Goal | prepare | ✅ |
| 3 | `profile` | Your Profile | prepare | ✅ |
| 4 | `eligibility` | Eligibility Check | match | ✅ |
| 5 | `country_recommendation` | Country Match | match | ✅ |
| 6 | `resume` | Resume | documents | ✅ |
| 7 | `cover_letter` | Cover Letter | documents | — |
| 8 | `job_discovery` | Job Discovery | apply | — |
| 9 | `job_applications` | Applications | apply | — |
| 10 | `application_tracking` | Application Tracking | apply | — |
| 11 | `interview_prep` | Interview Prep | interview | — |
| 12 | `interview` | Interview | interview | — |
| 13 | `offer_received` | Offer | interview | — |
| 14 | `work_permit_prep` | Work Permit Prep | immigrate | — |
| 15 | `visa_embassy_prep` | Visa/Embassy Prep | immigrate | — |
| 16 | `immigration_prep` | Immigration Prep | immigrate | — |
| 17 | `arrival_settlement` | Arrival & Settlement | settle | — |
| 18 | `pr_pathway` | Long-Term / PR | settle | — |

**`profiles`** gets 4 new nullable columns:
```
journey_stage         text references journey_stages(key), default 'welcome'
journey_completed_at  jsonb not null default '{}'   -- { [stage_key]: iso_timestamp }, denormalized cache for fast reads
target_country_id     uuid references countries(id)
-- primary_goal already exists (immigration_goal enum), reused as the "goal" half of stage 2
```

**`user_journey_progress`** (append-only audit trail — no `update`/`delete` policy, same posture as `eligibility_checks`):
```
id uuid pk
user_id uuid references auth.users
stage_key text references journey_stages(key)
completed_at timestamptz not null default now()
unique(user_id, stage_key)
```
Written once per user per stage, the same request that advances `journey_stage` and updates `journey_completed_at`. Feeds the recent-activity list.

**RLS:** `journey_stages` — public `select` only. `user_journey_progress` — `select`/`insert` where `auth.uid() = user_id`. `profiles`' new columns are covered by its existing `select`/`update` policies (RLS is row-level, not column-level) — no new policy needed there.

### 3.2 Migration backfill (existing users)

The migration must not default every existing profile to `'welcome'` — that would force already-active users (including the developer's own test account) back through onboarding. In the same migration, backfill `journey_stage` for existing rows using the same completion checks stage rules use: has `full_name` + `primary_goal` → at least `profile`; has a row in `eligibility_checks` → at least `eligibility`; has a row in `recommendation_runs` → at least `country_recommendation`; has a row in `resumes` → `resume`. Also backfill `journey_completed_at`/`user_journey_progress` rows for whichever stages that implies, using each table's earliest relevant `created_at` as the completion timestamp.

### 3.3 `lib/journey.ts` (new — pure logic, no I/O)

The code-side counterpart to the catalog, one entry per **active** stage:
```ts
interface StageContext {
  profile: Profile
  hasEligibilityCheck: boolean
  hasRecommendation: boolean
  hasResume: boolean
}
interface StageRule {
  isComplete(ctx: StageContext): boolean
  nextAction(ctx: StageContext): { label: string; href: string }
  blockedReason(ctx: StageContext): string | null
}
```
`app/dashboard/page.tsx` fetches the data (reusing the exact same queries the current dashboard already runs), builds one `StageContext`, and calls the rule for `profile.journey_stage` to get the Next Step card's content. Advancing to the next stage (writing `journey_stage`, `journey_completed_at`, and a `user_journey_progress` row) happens server-side right after the relevant save succeeds — e.g. the profile-form save path checks `isComplete` and advances if true. This module also exports the recent-activity aggregator (merges `user_journey_progress` with the existing tables' timestamps into one capped, sorted list — no new event-log table).

## 4. UI & component architecture

### 4.1 Routes

- `app/dashboard/layout.tsx` — unchanged auth check, plus: if `profile.journey_stage === 'welcome'`, redirect to `/dashboard/onboarding`.
- `app/dashboard/onboarding/page.tsx` (new) — server component; redirects away if the stage is already past `welcome`. Renders `onboarding-form.tsx`.
- `app/dashboard/page.tsx` (rewritten) — single data-fetching point: user, profile (incl. new journey columns + `target_country_id` join), the existing eligibility/recommendation/resume/roadmap/chat queries (unchanged shapes), active `journey_stages`, and `lib/journey.ts` outputs.

### 4.2 New components (flat in `components/dashboard/`, matching existing convention)

| Component | Purpose |
|---|---|
| `onboarding-form.tsx` | Client form: name, goal (`primary_goal`), target country (select sourced from the Supabase `countries` table — **not** `lib/countries.ts`, which stays scoped to public marketing pages per its existing doc comment). Captures both stage 1 (`welcome`) and stage 2 (`goal`) in one screen. On submit: saves profile, writes `user_journey_progress` rows for both `welcome` and `goal`, and sets `journey_stage` to `profile` (the next active stage, not yet complete — full profile fields like education/finances aren't collected here). |
| `journey-coach-greeting.tsx` | The single hero element: avatar/icon + a personalized sentence built from name + current stage + goal (e.g. "Hi Ahmed 👋 You're working on your profile — finish it to unlock eligibility checks for Canada."), plus one "Ask your coach" CTA into `/dashboard/chat`. Replaces the old plain "Welcome, {email}" header — one greeting, not two. |
| `journey-progress.tsx` | Stepper over active stages only. Desktop: horizontal dots + short labels + connecting line, checkmark for completed. Mobile: collapses to "Step 3 of 6 · Your Profile" + a slim `Progress` bar (reusing the already-installed `components/ui/progress.tsx`). |
| `next-step-card.tsx` | The most visually prominent card: stage label, one-line why-it-matters copy, primary CTA button. If `blockedReason` is non-null, renders it as a small inline note inside this same card rather than a separate competing card — in V1 the blocker and the next step are almost always the same resolution. |
| `journey-summary-card.tsx` | Combines goal + profile completion into one two-stat card: target country/flag + goal on one side, profile completion % + up to 3 missing fields on the other. |
| `resume-status-row.tsx` | Same compact pattern as today's resume card (count, or "not started" + CTA). |
| `recent-activity-list.tsx` | Renders the merged, capped (5) activity feed from `lib/journey.ts`. |

### 4.3 Page composition (single column, mobile-first, reusing the existing `max-w-4xl` shell — no shell/width changes needed)

`journey-coach-greeting` → `journey-progress` → `next-step-card` → `journey-summary-card` → `resume-status-row` → `recent-activity-list`.

A single column, not a two-column admin-style grid, is a deliberate choice: the brief explicitly says this should not feel like "complicated SaaS software," and a priority-ordered single stack reads top-to-bottom the way a coach's advice would, rather than inviting the eye to scan a panel of unrelated widgets.

## 5. User flow

**First-time candidate:** signs up → `/dashboard` → redirected to `/dashboard/onboarding` (stage = `welcome`) → fills name/goal/target country → stage advances to `profile` → lands on `/dashboard`, sees greeting + progress (step 1 of 6, `profile` current) + Next Step card ("Complete your profile" → `/dashboard/profile`).

**Returning candidate mid-journey:** `/dashboard` → greeting reflects current stage/goal → progress shows completed stages checked, current highlighted → Next Step points at whichever active stage isn't complete yet → summary/resume/activity cards reflect real saved data.

**Candidate who finishes all six V1 stages:** completing `resume` advances `journey_stage` to `cover_letter` (the next catalog row), same as any other stage completion — no special-casing needed. Because `cover_letter` is `is_active: false`, the stepper (which only ever renders active stages) treats "current stage is inactive" as "all active stages complete," and the Next Step card shows a "you're all caught up" state pointing at `/dashboard/roadmap` or `/dashboard/chat` as a soft next move. No dead end, no broken CTA, and no dashboard code changes needed when `cover_letter` eventually ships and becomes the real next stage.

## 6. Responsive & accessibility

**Mobile (< 640px):** stepper collapses to one line ("Step 3 of 6 · Your Profile") + `Progress` bar; all cards stack full-width; `journey-summary-card`'s two stats stack vertically instead of side-by-side.

**Accessibility:** the stepper uses `role="list"`/`listitem`, `aria-current="step"` on the active stage, and a visually-hidden text equivalent ("Step 3 of 6: Your Profile, in progress") since a dot-and-line UI alone isn't screen-reader legible. Completed/current/upcoming states always pair an icon + text label, never color alone. All CTAs are real `<Link>`/`<Button render=...>` elements (existing pattern), keyboard-reachable and focus-visible via the existing design system.

## 7. Empty, loading, and error states

- Brand-new users never see an empty dashboard — the layout redirect sends them to onboarding first.
- "No resume yet" / "no activity yet" each show a short one-line message + CTA, not blank space (matches the existing pattern already used for eligibility/recommendations/roadmap cards today).
- If `journey_stage` is ever unrecognized (bad/stale data), the page treats it as `welcome` rather than erroring — a safe default matching the column's own DB default.
- No new client-side loading spinners are required: this is an SSR'd server component reusing already-indexed, per-user-scoped queries (`user_id` indexes already exist on every relevant table).

## 8. Security & privacy

- `journey_stages`: RLS enabled, public `select` only — no write policy for regular users.
- `user_journey_progress`: RLS enabled, `select`/`insert` restricted to `auth.uid() = user_id`; no `update`/`delete` — append-only.
- `profiles`' new columns inherit its existing row-level `select`/`update` policies automatically.
- No new category of PII: `target_country_id` references the existing public `countries` table, same sensitivity as fields already on the profile.
- Onboarding reuses the exact client-side `.upsert()` pattern already in `profile-form.tsx`, under the user's own session — no service-role key, no new privilege-escalation surface.
- The coach greeting is derived from already-fetched request data, not a live model call — zero new network surface. The only place that talks to Gemini remains the existing, already-reviewed `/api/chat` route.

## 9. Extension points (future integrations — not implemented now)

Every future stage (job discovery through PR pathway) and every listed future integration (resume parsing, cover-letter generation, job boards, email, application tracking, interview prep, document processing, visa/immigration data, notifications, payments, calendar) follows the same two-step seam, with zero dashboard changes:

1. Add a `journey_stages` row (`is_active: false` until the feature ships, then flip to `true`).
2. Add one entry to the `lib/journey.ts` stage-rules map, pointing at whichever feature page eventually gets built.

`next-step-card`, `journey-progress`, and `recent-activity-list` are generic over "any active stage" — they don't know or care what a stage *is*. A future integration lives entirely inside its own feature page; the dashboard only ever holds a link plus a completion check, never provider-specific code. Because `journey_stage` is explicit rather than derived (Section 2, principle 2), a future backend job or webhook can also advance a user's stage server-side with no UI action existing for it yet — e.g. an email-parsing integration marking `interview` complete once a confirmation email arrives.

## 10. Acceptance criteria

1. A brand-new user (`journey_stage = 'welcome'`) visiting `/dashboard` is redirected to `/dashboard/onboarding`; completing it saves name/goal/target country, advances `journey_stage`, and records `user_journey_progress` rows.
2. An existing user with pre-existing profile/feature data is **not** routed to onboarding — the migration backfills their `journey_stage` from existing data, not a blanket default.
3. `/dashboard` renders: personalized greeting, progress indicator (active stages only), exactly one Next Step CTA, a blocker note only when applicable, a combined goal/profile-completion summary, resume status, and recent activity (or its empty state).
4. RLS verified: a second user's session cannot read the first user's `profiles` journey columns, `user_journey_progress`, or activity data.
5. The stepper and all new interactive elements are keyboard-navigable with `aria-current` and visually-hidden text equivalents.
6. The page works at 375px width with no horizontal scroll, and scales cleanly to desktop widths.
7. Existing routes (`/dashboard/eligibility`, `/recommendations`, `/resume`, `/roadmap`, `/chat`, top nav) are unmodified and regression-free.
8. Adding a future stage requires only a catalog row + one stage-rule entry + its own page — verified during implementation by adding one placeholder inactive stage as a smoke test, without shipping any dashboard UI change for it.
9. `npm run lint`, `npx tsc --noEmit`, and `npm run build` all pass clean.
