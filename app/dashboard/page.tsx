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
