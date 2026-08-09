import { scorePathway, type ApplicantFacts, type UnmetCriterion } from "@/lib/eligibility"
import type { Database, RecommendationDifficulty } from "@/types/database"
import type { PathwayWithCriteria } from "@/types/domain"

type Profile = Database["public"]["Tables"]["profiles"]["Row"]

const GOAL_TO_CATEGORY: Partial<Record<NonNullable<Profile["primary_goal"]>, string>> = {
  work: "work",
  study: "study",
  business: "business",
  permanent_residency: "permanent_residency",
  family: "family",
}

const CATEGORY_LABELS: Record<string, string> = {
  work: "work",
  study: "study",
  business: "business",
  permanent_residency: "permanent residency",
  investor: "investment",
  family: "family reunification",
  working_holiday: "working holiday",
}

/** Personalized to this applicant's own score, not an intrinsic pathway rating. */
export function deriveDifficulty(score: number): RecommendationDifficulty {
  if (score >= 75) return "easy"
  if (score >= 50) return "medium"
  return "hard"
}

function buildMatchReasons(
  pathway: PathwayWithCriteria,
  metCriteria: UnmetCriterion[],
  profile: Profile
): string[] {
  const reasons: string[] = []

  const requiredMet = metCriteria.filter((c) => c.isRequired)
  if (requiredMet.length > 0) {
    reasons.push(
      `Meets ${requiredMet.length} required criterion${requiredMet.length === 1 ? "" : "s"}: ${requiredMet
        .slice(0, 2)
        .map((c) => c.label)
        .join(", ")}`
    )
  }

  const optionalMet = metCriteria.filter((c) => !c.isRequired)
  if (optionalMet.length > 0) {
    reasons.push(
      `Also strong on: ${optionalMet
        .slice(0, 2)
        .map((c) => c.label)
        .join(", ")}`
    )
  }

  if (
    profile.primary_goal &&
    GOAL_TO_CATEGORY[profile.primary_goal] === pathway.category
  ) {
    reasons.push(
      `Matches your stated goal of ${CATEGORY_LABELS[pathway.category] ?? pathway.category}`
    )
  }

  if (reasons.length === 0) {
    reasons.push("Ranked on available criteria for this pathway")
  }

  return reasons
}

function buildNextSteps(
  pathway: PathwayWithCriteria,
  unmetCriteria: UnmetCriterion[]
): string[] {
  const steps: string[] = []

  unmetCriteria
    .filter((c) => c.isRequired)
    .forEach((c) => steps.push(`Work on: ${c.label}`))

  steps.push(
    `Review the official ${pathway.name} requirements for ${pathway.countries?.name ?? "this country"}`
  )
  steps.push("Gather supporting documents (ID, proof of funds, education credentials)")

  const optionalUnmet = unmetCriteria.filter((c) => !c.isRequired)
  if (optionalUnmet.length > 0) {
    steps.push(
      `Strengthen optional factors to improve your ranking: ${optionalUnmet
        .map((c) => c.label)
        .join(", ")}`
    )
  }

  return steps
}

/**
 * Orders scored pathways so ones the applicant actually qualifies for
 * outrank ones that merely score a little higher, since a pathway you don't
 * meet the hard requirements for isn't a better recommendation just because
 * its optional factors happen to be strong. Negative means `a` ranks first.
 */
function compareMatch(
  a: ReturnType<typeof scorePathway>,
  b: ReturnType<typeof scorePathway>
): number {
  if (a.meetsRequirements !== b.meetsRequirements) {
    return a.meetsRequirements ? -1 : 1
  }
  return b.score - a.score
}

export interface CountryRecommendationDraft {
  rank: number
  countryId: string
  pathwayId: string
  score: number
  difficulty: RecommendationDifficulty
  matchReasons: string[]
  nextSteps: string[]
  salaryMinUsd: number | null
  salaryMaxUsd: number | null
  processingTimeMinMonths: number | null
  processingTimeMaxMonths: number | null
  pathway: PathwayWithCriteria
}

/**
 * Ranks pathways down to their top-scoring pathway per country, then returns
 * the top `limit` countries. Only pathways with eligibility_criteria defined
 * are scoreable, so countries whose pathways have none yet are excluded
 * rather than shown with a misleading score.
 */
export function buildCountryRecommendations(
  pathways: PathwayWithCriteria[],
  profile: Profile,
  facts: ApplicantFacts,
  limit = 3
): CountryRecommendationDraft[] {
  const bestPerCountry = new Map<
    string,
    { pathway: PathwayWithCriteria; result: ReturnType<typeof scorePathway> }
  >()

  for (const pathway of pathways) {
    if (pathway.eligibility_criteria.length === 0 || !pathway.countries) continue

    const result = scorePathway(pathway.eligibility_criteria, facts)
    const existing = bestPerCountry.get(pathway.country_id)
    if (!existing || compareMatch(result, existing.result) < 0) {
      bestPerCountry.set(pathway.country_id, { pathway, result })
    }
  }

  return Array.from(bestPerCountry.values())
    .sort((a, b) => compareMatch(a.result, b.result))
    .slice(0, limit)
    .map(({ pathway, result }, index) => ({
      rank: index + 1,
      countryId: pathway.country_id,
      pathwayId: pathway.id,
      score: result.score,
      difficulty: deriveDifficulty(result.score),
      matchReasons: buildMatchReasons(pathway, result.metCriteria, profile),
      nextSteps: buildNextSteps(pathway, result.unmetCriteria),
      salaryMinUsd: pathway.salary_min_usd,
      salaryMaxUsd: pathway.salary_max_usd,
      processingTimeMinMonths: pathway.processing_time_min_months,
      processingTimeMaxMonths: pathway.processing_time_max_months,
      pathway,
    }))
}
