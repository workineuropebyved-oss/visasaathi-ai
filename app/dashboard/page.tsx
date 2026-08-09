import type { Metadata } from "next"
import Link from "next/link"
import {
  CalendarIcon,
  MailIcon,
  ShieldCheckIcon,
  ArrowRightIcon,
  CompassIcon,
  FileTextIcon,
} from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface LatestCheck {
  created_at: string
  eligibility_results: {
    score: number
    visa_pathways: {
      name: string
      countries: { name: string; flag_emoji: string } | null
    } | null
  }[]
}

interface LatestRecommendation {
  id: string
  created_at: string
  country_recommendations: {
    rank: number
    match_score: number
    countries: { name: string; flag_emoji: string } | null
  }[]
}

export const metadata: Metadata = {
  title: "Dashboard",
}

function formatDate(value: string | undefined) {
  if (!value) return "—"
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: latestCheck } = await supabase
    .from("eligibility_checks")
    .select(
      "created_at, eligibility_results(score, visa_pathways(name, countries(name, flag_emoji)))"
    )
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  const topResult = (latestCheck as LatestCheck | null)?.eligibility_results
    .slice()
    .sort((a, b) => b.score - a.score)[0]

  const { data: latestRun } = await supabase
    .from("recommendation_runs")
    .select("id, created_at, country_recommendations(rank, match_score, countries(name, flag_emoji))")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  const topRecommendation = (
    latestRun as LatestRecommendation | null
  )?.country_recommendations.find((r) => r.rank === 1)

  const { count: resumeCount } = await supabase
    .from("resumes")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user!.id)

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome{user?.email ? `, ${user.email.split("@")[0]}` : ""}
        </h1>
        <p className="mt-1 text-muted-foreground">
          This is your protected dashboard. Only you can see this page.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Your session details</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MailIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd className="truncate text-sm font-medium">{user?.email ?? "—"}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ShieldCheckIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Email verified</dt>
                <dd className="text-sm font-medium">
                  {user?.email_confirmed_at ? (
                    <Badge variant="secondary" className="mt-0.5">Verified</Badge>
                  ) : (
                    <Badge variant="outline" className="mt-0.5">Pending</Badge>
                  )}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CalendarIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Member since</dt>
                <dd className="text-sm font-medium">{formatDate(user?.created_at)}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CalendarIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">Last sign in</dt>
                <dd className="text-sm font-medium">{formatDate(user?.last_sign_in_at)}</dd>
              </div>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Eligibility Check</CardTitle>
          <CardDescription>
            {topResult
              ? `Last checked ${formatDate(latestCheck!.created_at)}`
              : "See which visa pathways you currently qualify for"}
          </CardDescription>
        </CardHeader>
        {topResult?.visa_pathways && (
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Your top match was{" "}
              <span className="font-medium text-foreground">
                {topResult.visa_pathways.countries?.flag_emoji}{" "}
                {topResult.visa_pathways.name}
              </span>{" "}
              ({topResult.visa_pathways.countries?.name}) at{" "}
              <span className="font-medium text-foreground">
                {topResult.score}%
              </span>{" "}
              match.
            </p>
          </CardContent>
        )}
        <CardFooter className="justify-end border-t-0 bg-transparent p-0 pt-2">
          <Button render={<Link href="/dashboard/eligibility" />}>
            {topResult ? "Run again" : "Run eligibility check"}
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Country Recommendations</CardTitle>
          <CardDescription>
            {topRecommendation
              ? `Last generated ${formatDate(latestRun!.created_at)}`
              : "See your top matched countries and next steps"}
          </CardDescription>
        </CardHeader>
        {topRecommendation && (
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Your #1 recommendation was{" "}
              <span className="font-medium text-foreground">
                {topRecommendation.countries?.flag_emoji}{" "}
                {topRecommendation.countries?.name}
              </span>{" "}
              at{" "}
              <span className="font-medium text-foreground">
                {topRecommendation.match_score}%
              </span>{" "}
              match.
            </p>
          </CardContent>
        )}
        <CardFooter className="justify-end border-t-0 bg-transparent p-0 pt-2">
          <Button
            variant={topRecommendation ? "outline" : "default"}
            render={
              <Link
                href={
                  topRecommendation
                    ? "/dashboard/recommendations"
                    : "/dashboard/eligibility"
                }
              />
            }
          >
            {topRecommendation ? "View recommendations" : "Get recommendations"}
            {topRecommendation ? (
              <ArrowRightIcon data-icon="inline-end" />
            ) : (
              <CompassIcon data-icon="inline-end" />
            )}
          </Button>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Resumes</CardTitle>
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
    </div>
  )
}
