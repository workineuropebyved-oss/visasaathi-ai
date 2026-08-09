import Link from "next/link"
import {
  BanknoteIcon,
  ClockIcon,
  FileTextIcon,
  GaugeIcon,
  ListChecksIcon,
} from "lucide-react"

import type { CountryRecommendationView } from "@/types/domain"
import { formatMonthRange, formatUsdRange } from "@/lib/format"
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
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"

const CATEGORY_LABELS: Record<string, string> = {
  work: "Work",
  study: "Study",
  business: "Business",
  permanent_residency: "Permanent Residency",
  investor: "Investor",
  family: "Family",
  working_holiday: "Working Holiday",
}

const DIFFICULTY_STYLES = {
  easy: { label: "Easy", variant: "secondary" as const },
  medium: { label: "Medium", variant: "outline" as const },
  hard: { label: "Hard", variant: "destructive" as const },
}

export function RecommendationCard({
  recommendation,
}: {
  recommendation: CountryRecommendationView
}) {
  const difficulty = DIFFICULTY_STYLES[recommendation.difficulty]

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Badge variant="outline" className="rounded-full">
                #{recommendation.rank}
              </Badge>
              <span aria-hidden>{recommendation.countryFlag}</span>
              {recommendation.countryName}
            </CardTitle>
            <CardDescription>
              {recommendation.pathwayName} ·{" "}
              {CATEGORY_LABELS[recommendation.pathwayCategory] ??
                recommendation.pathwayCategory}
            </CardDescription>
          </div>
          <Badge variant={difficulty.variant}>{difficulty.label}</Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <Progress value={recommendation.matchScore}>
          <div className="flex w-full items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 font-medium">
              <GaugeIcon className="size-4 text-muted-foreground" />
              Eligibility match
            </span>
            <span className="font-medium tabular-nums">
              {recommendation.matchScore}%
            </span>
          </div>
        </Progress>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex items-start gap-2">
            <BanknoteIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Estimated salary</p>
              <p className="font-medium">
                {formatUsdRange(
                  recommendation.salaryMinUsd,
                  recommendation.salaryMaxUsd
                )}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <ClockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Processing time</p>
              <p className="font-medium">
                {formatMonthRange(
                  recommendation.processingTimeMinMonths,
                  recommendation.processingTimeMaxMonths
                )}
              </p>
            </div>
          </div>
        </div>

        <Separator />

        <div>
          <p className="text-sm font-medium">Why this matches you</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm text-muted-foreground">
            {recommendation.matchReasons.map((reason) => (
              <li key={reason} className="flex gap-2">
                <span aria-hidden>·</span>
                {reason}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <ListChecksIcon className="size-4 text-muted-foreground" />
            Next steps
          </p>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm text-muted-foreground">
            {recommendation.nextSteps.map((step) => (
              <li key={step} className="flex gap-2">
                <span aria-hidden>·</span>
                {step}
              </li>
            ))}
          </ul>
        </div>
      </CardContent>

      <CardFooter className="justify-end">
        <Button
          variant="outline"
          size="sm"
          render={
            <Link
              href={`/dashboard/resume/new?recommendation=${recommendation.id}`}
            />
          }
        >
          <FileTextIcon data-icon="inline-start" />
          Build resume for this country
        </Button>
      </CardFooter>
    </Card>
  )
}
