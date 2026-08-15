import type { Metadata } from "next"

import { createClient } from "@/lib/supabase/server"
import { NewResumeForm } from "@/components/dashboard/new-resume-form"

export const metadata: Metadata = {
  title: "New Resume",
}

interface RecommendationRow {
  id: string
  match_score: number
  countries: { name: string; flag_emoji: string } | null
  visa_pathways: { name: string } | null
  recommendation_runs: { created_at: string } | null
}

export default async function NewResumePage({
  searchParams,
}: {
  searchParams: Promise<{ recommendation?: string }>
}) {
  const { recommendation: preselectedId } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [{ data: profile }, { data: recommendations }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, journey_stage")
      .eq("id", user!.id)
      .single(),
    supabase
      .from("country_recommendations")
      .select(
        "id, match_score, countries(name, flag_emoji), visa_pathways(name), recommendation_runs(created_at)"
      ),
  ])

  const sortedRecommendations = (
    (recommendations ?? []) as unknown as RecommendationRow[]
  ).sort((a, b) => {
    const aTime = a.recommendation_runs?.created_at ?? ""
    const bTime = b.recommendation_runs?.created_at ?? ""
    return bTime.localeCompare(aTime)
  })

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">New Resume</h1>
        <p className="mt-1 text-muted-foreground">
          Tailor it to one of your saved country recommendations, or start
          generic.
        </p>
      </div>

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
    </div>
  )
}
