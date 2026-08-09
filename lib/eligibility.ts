import type { Database } from "@/types/database"

type Criterion = Database["public"]["Tables"]["eligibility_criteria"]["Row"]
type Profile = Database["public"]["Tables"]["profiles"]["Row"]

export type ApplicantFacts = Record<string, unknown>

/** Derives the flat fact map eligibility_criteria.field_key values are checked against. */
export function profileToFacts(profile: Profile): ApplicantFacts {
  return {
    age: profile.date_of_birth ? calculateAge(profile.date_of_birth) : null,
    years_work_experience: profile.years_work_experience,
    highest_education: profile.highest_education,
    english_proficiency_score: profile.english_proficiency_score,
    liquid_funds_usd: profile.liquid_funds_usd,
    annual_income_usd: profile.annual_income_usd,
    dependents_count: profile.dependents_count,
    marital_status: profile.marital_status,
    primary_goal: profile.primary_goal,
    nationality: profile.nationality,
  }
}

function calculateAge(dateOfBirth: string): number {
  const dob = new Date(dateOfBirth)
  const today = new Date()
  let age = today.getFullYear() - dob.getFullYear()
  const hadBirthdayThisYear =
    today.getMonth() > dob.getMonth() ||
    (today.getMonth() === dob.getMonth() && today.getDate() >= dob.getDate())
  if (!hadBirthdayThisYear) age -= 1
  return age
}

interface BetweenRange {
  min: number
  max: number
}

function isBetweenRange(value: unknown): value is BetweenRange {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as BetweenRange).min === "number" &&
    typeof (value as BetweenRange).max === "number"
  )
}

function passesCriterion(
  operator: Criterion["operator"],
  factValue: unknown,
  ruleValue: unknown
): boolean {
  if (factValue === null || factValue === undefined) return false

  switch (operator) {
    case "gte":
      return (
        typeof factValue === "number" &&
        typeof ruleValue === "number" &&
        factValue >= ruleValue
      )
    case "lte":
      return (
        typeof factValue === "number" &&
        typeof ruleValue === "number" &&
        factValue <= ruleValue
      )
    case "eq":
      return factValue === ruleValue
    case "in":
      return Array.isArray(ruleValue) && ruleValue.includes(factValue)
    case "between":
      return (
        typeof factValue === "number" &&
        isBetweenRange(ruleValue) &&
        factValue >= ruleValue.min &&
        factValue <= ruleValue.max
      )
    default:
      return false
  }
}

export interface UnmetCriterion {
  fieldKey: string
  label: string
  isRequired: boolean
}

export interface PathwayScore {
  score: number
  meetsRequirements: boolean
  metCriteria: UnmetCriterion[]
  unmetCriteria: UnmetCriterion[]
}

function weightedPassRate(evaluations: { criterion: Criterion; passed: boolean }[]): number {
  const totalWeight = evaluations.reduce((sum, e) => sum + e.criterion.weight, 0)
  if (totalWeight === 0) return 1
  const earnedWeight = evaluations
    .filter((e) => e.passed)
    .reduce((sum, e) => sum + e.criterion.weight, 0)
  return earnedWeight / totalWeight
}

const REQUIRED_SHARE = 0.7
const OPTIONAL_SHARE = 0.3

/**
 * Scores one pathway's criteria against an applicant's facts.
 *
 * Required and optional criteria are scored separately, then combined so
 * required criteria dominate (70/30): pooling every criterion's weight into
 * one bucket let a pathway with lots of optional factors score deceptively
 * high while still failing a hard requirement, which is exactly what
 * `meetsRequirements` is supposed to warn about. Combining them keeps score
 * and meetsRequirements from telling contradictory stories.
 */
export function scorePathway(
  criteria: Criterion[],
  facts: ApplicantFacts
): PathwayScore {
  const evaluations = criteria.map((criterion) => ({
    criterion,
    passed: passesCriterion(criterion.operator, facts[criterion.field_key], criterion.value),
  }))

  const requiredEvaluations = evaluations.filter((e) => e.criterion.is_required)
  const optionalEvaluations = evaluations.filter((e) => !e.criterion.is_required)

  const meetsRequirements = requiredEvaluations.every((e) => e.passed)

  const requiredScore = weightedPassRate(requiredEvaluations)
  const optionalScore = weightedPassRate(optionalEvaluations)

  const score = Math.round(
    (requiredEvaluations.length === 0
      ? optionalScore
      : optionalEvaluations.length === 0
        ? requiredScore
        : requiredScore * REQUIRED_SHARE + optionalScore * OPTIONAL_SHARE) * 100
  )

  const toCriterionSummary = (e: (typeof evaluations)[number]) => ({
    fieldKey: e.criterion.field_key,
    label: e.criterion.label,
    isRequired: e.criterion.is_required,
  })

  const metCriteria = evaluations.filter((e) => e.passed).map(toCriterionSummary)
  const unmetCriteria = evaluations.filter((e) => !e.passed).map(toCriterionSummary)

  return { score, meetsRequirements, metCriteria, unmetCriteria }
}
