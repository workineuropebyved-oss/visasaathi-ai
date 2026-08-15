"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CircleCheckIcon, CircleAlertIcon, SparklesIcon } from "lucide-react"

import { createClient } from "@/lib/supabase/client"
import type { SupabaseClient } from "@supabase/supabase-js"
import { profileToFacts, scorePathway } from "@/lib/eligibility"
import { buildCountryRecommendations } from "@/lib/recommendations"
import { advanceJourneyStage } from "@/lib/journey-advance"
import type { Database } from "@/types/database"
import type { PathwayWithCriteria } from "@/types/domain"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"

type Profile = Database["public"]["Tables"]["profiles"]["Row"]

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

const CATEGORY_LABELS: Record<string, string> = {
  work: "Work",
  study: "Study",
  business: "Business",
  permanent_residency: "Permanent Residency",
  investor: "Investor",
  family: "Family",
  working_holiday: "Working Holiday",
}

interface RecentCheck {
  id: string
  created_at: string
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export function EligibilityChecker({
  profile,
  pathways,
  recentChecks,
}: {
  profile: Profile | null
  pathways: PathwayWithCriteria[]
  recentChecks: RecentCheck[]
}) {
  const router = useRouter()
  const [isSaving, setIsSaving] = useState(false)
  const [isGeneratingRecommendations, setIsGeneratingRecommendations] =
    useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedChecks, setSavedChecks] = useState(recentChecks)

  const facts = useMemo(
    () => profileToFacts(profile ?? EMPTY_PROFILE),
    [profile]
  )

  const isProfileSparse =
    facts.age == null &&
    facts.highest_education == null &&
    facts.years_work_experience == null

  const scoredPathways = pathways.filter(
    (pathway) => pathway.eligibility_criteria.length > 0
  )
  const comingSoonPathways = pathways.filter(
    (pathway) => pathway.eligibility_criteria.length === 0
  )

  const results = useMemo(
    () =>
      scoredPathways
        .map((pathway) => ({
          pathway,
          ...scorePathway(pathway.eligibility_criteria, facts),
        }))
        .sort((a, b) => b.score - a.score),
    [scoredPathways, facts]
  )

  /** Inserts an eligibility_checks row plus its per-pathway results; throws on failure. */
  async function persistCheck(supabase: SupabaseClient<Database>, userId: string) {
    const { data: check, error: checkError } = await supabase
      .from("eligibility_checks")
      .insert({ user_id: userId, profile_snapshot: facts })
      .select("id, created_at")
      .single()

    if (checkError || !check) {
      throw new Error(checkError?.message ?? "Could not save this check.")
    }

    const { error: resultsError } = await supabase
      .from("eligibility_results")
      .insert(
        results.map((result) => ({
          check_id: check.id,
          pathway_id: result.pathway.id,
          score: result.score,
          meets_requirements: result.meetsRequirements,
          unmet_criteria: result.unmetCriteria,
        }))
      )

    if (resultsError) throw new Error(resultsError.message)

    return check
  }

  async function handleSave() {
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

    try {
      const check = await persistCheck(supabase, user.id)
      setSavedChecks((prev) => [check, ...prev].slice(0, 5))

      if (profile?.journey_stage === "eligibility") {
        await advanceJourneyStage(supabase, {
          userId: user.id,
          currentStage: "eligibility",
          completedStageKey: "eligibility",
          nextStageKey: "country_recommendation",
        })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this check.")
    } finally {
      setIsSaving(false)
    }
  }

  async function handleGetRecommendations() {
    setIsGeneratingRecommendations(true)
    setError(null)

    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setError("Your session expired. Please log in again.")
      setIsGeneratingRecommendations(false)
      return
    }

    let stage = profile?.journey_stage ?? "welcome"

    try {
      const drafts = buildCountryRecommendations(
        pathways,
        profile ?? EMPTY_PROFILE,
        facts
      )

      if (drafts.length === 0) {
        throw new Error(
          "Not enough scored pathways yet to build a recommendation."
        )
      }

      const check = await persistCheck(supabase, user.id)
      setSavedChecks((prev) => [check, ...prev].slice(0, 5))

      if (stage === "eligibility") {
        await advanceJourneyStage(supabase, {
          userId: user.id,
          currentStage: "eligibility",
          completedStageKey: "eligibility",
          nextStageKey: "country_recommendation",
        })
        stage = "country_recommendation"
      }

      const { data: run, error: runError } = await supabase
        .from("recommendation_runs")
        .insert({ user_id: user.id, eligibility_check_id: check.id })
        .select("id")
        .single()

      if (runError || !run) {
        throw new Error(
          runError?.message ?? "Could not create recommendation run."
        )
      }

      const { error: recommendationsError } = await supabase
        .from("country_recommendations")
        .insert(
          drafts.map((draft) => ({
            run_id: run.id,
            rank: draft.rank,
            country_id: draft.countryId,
            pathway_id: draft.pathwayId,
            match_score: draft.score,
            difficulty: draft.difficulty,
            match_reasons: draft.matchReasons,
            next_steps: draft.nextSteps,
            salary_min_usd: draft.salaryMinUsd,
            salary_max_usd: draft.salaryMaxUsd,
            processing_time_min_months: draft.processingTimeMinMonths,
            processing_time_max_months: draft.processingTimeMaxMonths,
          }))
        )

      if (recommendationsError) throw new Error(recommendationsError.message)

      if (stage === "country_recommendation") {
        await advanceJourneyStage(supabase, {
          userId: user.id,
          currentStage: "country_recommendation",
          completedStageKey: "country_recommendation",
          nextStageKey: "resume",
        })
      }

      router.push(`/dashboard/recommendations?run=${run.id}`)
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not generate recommendations."
      )
      setIsGeneratingRecommendations(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {isProfileSparse && (
        <Alert>
          <AlertDescription>
            Your profile is mostly empty, so results below won&apos;t be
            accurate yet.{" "}
            <Link href="/dashboard/profile">Complete your profile</Link> for
            a real match.
          </AlertDescription>
        </Alert>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {results.length} pathway{results.length === 1 ? "" : "s"} scored
          against your profile
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={handleSave}
            disabled={isSaving || results.length === 0}
          >
            {isSaving ? "Saving…" : "Save this check"}
          </Button>
          <Button
            onClick={handleGetRecommendations}
            disabled={isGeneratingRecommendations || results.length === 0}
          >
            <SparklesIcon data-icon="inline-start" />
            {isGeneratingRecommendations
              ? "Generating…"
              : "Get country recommendations"}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-4">
        {results.map(({ pathway, score, meetsRequirements, unmetCriteria }) => (
          <Card key={pathway.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <span aria-hidden>{pathway.countries?.flag_emoji}</span>
                    {pathway.name}
                  </CardTitle>
                  <CardDescription>
                    {pathway.countries?.name} ·{" "}
                    {CATEGORY_LABELS[pathway.category] ?? pathway.category}
                  </CardDescription>
                </div>
                <Badge variant={meetsRequirements ? "secondary" : "outline"}>
                  {meetsRequirements ? (
                    <>
                      <CircleCheckIcon data-icon="inline-start" />
                      Meets requirements
                    </>
                  ) : (
                    <>
                      <CircleAlertIcon data-icon="inline-start" />
                      Missing requirements
                    </>
                  )}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${score}%` }}
                  />
                </div>
                <span className="w-10 shrink-0 text-right text-sm font-medium tabular-nums">
                  {score}%
                </span>
              </div>

              {unmetCriteria.length > 0 && (
                <ul className="mt-3 flex flex-col gap-1 text-sm text-muted-foreground">
                  {unmetCriteria.map((criterion) => (
                    <li key={criterion.fieldKey}>
                      {criterion.isRequired ? "Required: " : "Preferred: "}
                      {criterion.label}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {comingSoonPathways.length > 0 && (
        <div>
          <h2 className="text-sm font-medium text-muted-foreground">
            More pathways we cover (eligibility rules coming soon)
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {comingSoonPathways.map((pathway) => (
              <div
                key={pathway.id}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm ring-1 ring-foreground/10"
              >
                <span aria-hidden>{pathway.countries?.flag_emoji}</span>
                <span className="truncate">{pathway.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {savedChecks.length > 0 && (
        <div>
          <h2 className="text-sm font-medium text-muted-foreground">
            Recent saved checks
          </h2>
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {savedChecks.map((check) => (
              <li key={check.id} className="text-muted-foreground">
                {formatDate(check.created_at)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
