import type { Metadata } from "next"
import Link from "next/link"
import { CompassIcon } from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { cn } from "@/lib/utils"
import type { CountryRecommendationView } from "@/types/domain"
import type { RecommendationDifficulty } from "@/types/database"
import { RecommendationCard } from "@/components/dashboard/recommendation-card"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"

export const metadata: Metadata = {
  title: "Recommendations",
}

interface RecommendationRow {
  id: string
  rank: number
  match_score: number
  difficulty: RecommendationDifficulty
  match_reasons: string[]
  next_steps: string[]
  salary_min_usd: number | null
  salary_max_usd: number | null
  processing_time_min_months: number | null
  processing_time_max_months: number | null
  countries: { name: string; flag_emoji: string } | null
  visa_pathways: { name: string; category: string } | null
}

function toView(row: RecommendationRow): CountryRecommendationView {
  return {
    id: row.id,
    rank: row.rank,
    countryName: row.countries?.name ?? "Unknown country",
    countryFlag: row.countries?.flag_emoji ?? "🌍",
    pathwayName: row.visa_pathways?.name ?? "Unknown pathway",
    pathwayCategory: row.visa_pathways?.category ?? "work",
    matchScore: row.match_score,
    difficulty: row.difficulty,
    matchReasons: row.match_reasons,
    nextSteps: row.next_steps,
    salaryMinUsd: row.salary_min_usd,
    salaryMaxUsd: row.salary_max_usd,
    processingTimeMinMonths: row.processing_time_min_months,
    processingTimeMaxMonths: row.processing_time_max_months,
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export default async function RecommendationsPage({
  searchParams,
}: {
  searchParams: Promise<{ run?: string }>
}) {
  const { run: requestedRunId } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: runs } = await supabase
    .from("recommendation_runs")
    .select("id, created_at")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(10)

  const activeRun =
    (requestedRunId && runs?.find((r) => r.id === requestedRunId)) ||
    runs?.[0]

  if (!activeRun) {
    return (
      <div className="flex flex-col gap-8">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Recommendations
          </h1>
          <p className="mt-1 text-muted-foreground">
            Your personalized country shortlist will appear here.
          </p>
        </div>

        <Card>
          <CardHeader className="items-center text-center">
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CompassIcon className="size-5" />
            </span>
            <CardTitle className="mt-2">No recommendations yet</CardTitle>
            <CardDescription>
              Run the eligibility checker first, then generate your top
              country matches.
            </CardDescription>
            <Button className="mt-4" render={<Link href="/dashboard/eligibility" />}>
              Go to eligibility check
            </Button>
          </CardHeader>
        </Card>
      </div>
    )
  }

  const { data: recommendations } = await supabase
    .from("country_recommendations")
    .select(
      "id, rank, match_score, difficulty, match_reasons, next_steps, salary_min_usd, salary_max_usd, processing_time_min_months, processing_time_max_months, countries(name, flag_emoji), visa_pathways(name, category)"
    )
    .eq("run_id", activeRun.id)
    .order("rank")

  const views = ((recommendations ?? []) as unknown as RecommendationRow[]).map(
    toView
  )

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Recommendations
        </h1>
        <p className="mt-1 text-muted-foreground">
          Generated {formatDate(activeRun.created_at)} · your top{" "}
          {views.length} country match{views.length === 1 ? "" : "es"}
        </p>
      </div>

      <div className="flex flex-col gap-5">
        {views.map((view) => (
          <RecommendationCard key={view.rank} recommendation={view} />
        ))}
      </div>

      {runs && runs.length > 1 && (
        <div>
          <h2 className="text-sm font-medium text-muted-foreground">
            Previous recommendations
          </h2>
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {runs.map((run) => (
              <li key={run.id}>
                <Link
                  href={`/dashboard/recommendations?run=${run.id}`}
                  className={cn(
                    "text-muted-foreground underline-offset-4 hover:text-foreground hover:underline",
                    run.id === activeRun.id && "font-medium text-foreground"
                  )}
                >
                  {formatDate(run.created_at)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
