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
