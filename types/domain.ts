import type { Database, RecommendationDifficulty } from "@/types/database"

export type PathwayWithCriteria =
  Database["public"]["Tables"]["visa_pathways"]["Row"] & {
    countries: Database["public"]["Tables"]["countries"]["Row"] | null
    eligibility_criteria: Database["public"]["Tables"]["eligibility_criteria"]["Row"][]
  }

/** Presentational view model for a single ranked country recommendation. */
export interface CountryRecommendationView {
  id: string
  rank: number
  countryName: string
  countryFlag: string
  pathwayName: string
  pathwayCategory: string
  matchScore: number
  difficulty: RecommendationDifficulty
  matchReasons: string[]
  nextSteps: string[]
  salaryMinUsd: number | null
  salaryMaxUsd: number | null
  processingTimeMinMonths: number | null
  processingTimeMaxMonths: number | null
}

/** Shape stored inside resumes.work_experience (jsonb array). `id` is a client-side key only. */
export interface WorkExperienceEntry {
  id: string
  company: string
  title: string
  location: string
  startDate: string
  endDate: string
  isCurrent: boolean
  description: string
}

/** Shape stored inside resumes.education (jsonb array). `id` is a client-side key only. */
export interface EducationEntry {
  id: string
  institution: string
  degree: string
  fieldOfStudy: string
  startDate: string
  endDate: string
}
