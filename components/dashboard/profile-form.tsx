"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { createClient } from "@/lib/supabase/client"
import type {
  Database,
  EducationLevel,
  ImmigrationGoal,
  MaritalStatus,
} from "@/types/database"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { isStageComplete } from "@/lib/journey"
import { advanceJourneyStage } from "@/lib/journey-advance"

type Profile = Database["public"]["Tables"]["profiles"]["Row"]

const EDUCATION_LEVELS: { value: EducationLevel; label: string }[] = [
  { value: "high_school", label: "High school" },
  { value: "diploma", label: "Diploma / vocational" },
  { value: "bachelors", label: "Bachelor's degree" },
  { value: "masters", label: "Master's degree" },
  { value: "phd", label: "PhD" },
]

const MARITAL_STATUSES: { value: MaritalStatus; label: string }[] = [
  { value: "single", label: "Single" },
  { value: "married", label: "Married" },
  { value: "other", label: "Other" },
]

const GOALS: { value: ImmigrationGoal; label: string }[] = [
  { value: "work", label: "Work abroad" },
  { value: "study", label: "Study abroad" },
  { value: "business", label: "Start a business" },
  { value: "permanent_residency", label: "Permanent residency" },
  { value: "family", label: "Join family" },
  { value: "exploring", label: "Still exploring" },
]

interface ProfileFormValues {
  full_name: string
  date_of_birth: string
  nationality: string
  current_country: string
  highest_education: EducationLevel | ""
  field_of_study: string
  years_work_experience: string
  occupation: string
  annual_income_usd: string
  liquid_funds_usd: string
  english_proficiency_score: string
  marital_status: MaritalStatus | ""
  dependents_count: string
  primary_goal: ImmigrationGoal | ""
  target_country_id: string
}

function toFormValues(profile: Profile | null): ProfileFormValues {
  return {
    full_name: profile?.full_name ?? "",
    date_of_birth: profile?.date_of_birth ?? "",
    nationality: profile?.nationality ?? "",
    current_country: profile?.current_country ?? "",
    highest_education: profile?.highest_education ?? "",
    field_of_study: profile?.field_of_study ?? "",
    years_work_experience: profile?.years_work_experience?.toString() ?? "",
    occupation: profile?.occupation ?? "",
    annual_income_usd: profile?.annual_income_usd?.toString() ?? "",
    liquid_funds_usd: profile?.liquid_funds_usd?.toString() ?? "",
    english_proficiency_score:
      profile?.english_proficiency_score?.toString() ?? "",
    marital_status: profile?.marital_status ?? "",
    dependents_count: profile?.dependents_count?.toString() ?? "0",
    primary_goal: profile?.primary_goal ?? "",
    target_country_id: profile?.target_country_id ?? "",
  }
}

function toNullableNumber(value: string): number | null {
  if (value.trim() === "") return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function ProfileForm({
  profile,
  countries,
}: {
  profile: Profile | null
  countries: { id: string; name: string; flag_emoji: string }[]
}) {
  const [values, setValues] = useState<ProfileFormValues>(() =>
    toFormValues(profile)
  )
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)
  const router = useRouter()

  function update<K extends keyof ProfileFormValues>(
    key: K,
    value: ProfileFormValues[K]
  ) {
    setJustSaved(false)
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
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

    const { error: upsertError } = await supabase.from("profiles").upsert({
      id: user.id,
      full_name: values.full_name || null,
      date_of_birth: values.date_of_birth || null,
      nationality: values.nationality || null,
      current_country: values.current_country || null,
      highest_education: values.highest_education || null,
      field_of_study: values.field_of_study || null,
      years_work_experience: toNullableNumber(values.years_work_experience),
      occupation: values.occupation || null,
      annual_income_usd: toNullableNumber(values.annual_income_usd),
      liquid_funds_usd: toNullableNumber(values.liquid_funds_usd),
      english_proficiency_score: toNullableNumber(
        values.english_proficiency_score
      ),
      marital_status: values.marital_status || null,
      dependents_count: toNullableNumber(values.dependents_count) ?? 0,
      primary_goal: values.primary_goal || null,
      target_country_id: values.target_country_id || null,
    })

    setIsSaving(false)

    if (upsertError) {
      setError(upsertError.message)
      return
    }

    if (profile && profile.journey_stage === "profile") {
      const updatedProfile: Profile = {
        ...profile,
        full_name: values.full_name || null,
        date_of_birth: values.date_of_birth || null,
        nationality: values.nationality || null,
        current_country: values.current_country || null,
        highest_education: values.highest_education || null,
        field_of_study: values.field_of_study || null,
        years_work_experience: toNullableNumber(values.years_work_experience),
        occupation: values.occupation || null,
        annual_income_usd: toNullableNumber(values.annual_income_usd),
        liquid_funds_usd: toNullableNumber(values.liquid_funds_usd),
        english_proficiency_score: toNullableNumber(
          values.english_proficiency_score
        ),
        marital_status: values.marital_status || null,
        dependents_count: toNullableNumber(values.dependents_count) ?? 0,
        primary_goal: values.primary_goal || null,
      }

      if (
        isStageComplete("profile", {
          profile: updatedProfile,
          hasEligibilityCheck: false,
          hasRecommendation: false,
          hasResume: false,
        })
      ) {
        await advanceJourneyStage(supabase, {
          userId: user.id,
          currentStage: "profile",
          completedStageKey: "profile",
          nextStageKey: "eligibility",
        })
      }
    }

    setJustSaved(true)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Personal details</CardTitle>
          <CardDescription>Who you are and where you&apos;re from</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="full_name">Full name</Label>
            <Input
              id="full_name"
              value={values.full_name}
              onChange={(e) => update("full_name", e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="date_of_birth">Date of birth</Label>
            <Input
              id="date_of_birth"
              type="date"
              value={values.date_of_birth}
              onChange={(e) => update("date_of_birth", e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="nationality">Nationality (country code)</Label>
            <Input
              id="nationality"
              placeholder="e.g. IN"
              maxLength={2}
              value={values.nationality}
              onChange={(e) =>
                update("nationality", e.target.value.toUpperCase())
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="current_country">
              Current country (country code)
            </Label>
            <Input
              id="current_country"
              placeholder="e.g. IN"
              maxLength={2}
              value={values.current_country}
              onChange={(e) =>
                update("current_country", e.target.value.toUpperCase())
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="marital_status">Marital status</Label>
            <Select
              value={values.marital_status || null}
              onValueChange={(value) =>
                update("marital_status", (value as MaritalStatus) ?? "")
              }
            >
              <SelectTrigger id="marital_status" className="w-full">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {MARITAL_STATUSES.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="dependents_count">Dependents</Label>
            <Input
              id="dependents_count"
              type="number"
              min={0}
              value={values.dependents_count}
              onChange={(e) => update("dependents_count", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Education &amp; work</CardTitle>
          <CardDescription>Your qualifications and experience</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="highest_education">Highest education</Label>
            <Select
              value={values.highest_education || null}
              onValueChange={(value) =>
                update("highest_education", (value as EducationLevel) ?? "")
              }
            >
              <SelectTrigger id="highest_education" className="w-full">
                <SelectValue placeholder="Select level" />
              </SelectTrigger>
              <SelectContent>
                {EDUCATION_LEVELS.map((level) => (
                  <SelectItem key={level.value} value={level.value}>
                    {level.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="field_of_study">Field of study</Label>
            <Input
              id="field_of_study"
              placeholder="e.g. Computer Science"
              value={values.field_of_study}
              onChange={(e) => update("field_of_study", e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="occupation">Current occupation</Label>
            <Input
              id="occupation"
              value={values.occupation}
              onChange={(e) => update("occupation", e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="years_work_experience">
              Years of work experience
            </Label>
            <Input
              id="years_work_experience"
              type="number"
              min={0}
              step="0.5"
              value={values.years_work_experience}
              onChange={(e) =>
                update("years_work_experience", e.target.value)
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="english_proficiency_score">
              English proficiency score
            </Label>
            <Input
              id="english_proficiency_score"
              type="number"
              min={0}
              max={9}
              step="0.5"
              placeholder="IELTS-equivalent, 0-9"
              value={values.english_proficiency_score}
              onChange={(e) =>
                update("english_proficiency_score", e.target.value)
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Finances &amp; goals</CardTitle>
          <CardDescription>
            What you&apos;re working with and aiming for
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="annual_income_usd">Annual income (USD)</Label>
            <Input
              id="annual_income_usd"
              type="number"
              min={0}
              value={values.annual_income_usd}
              onChange={(e) => update("annual_income_usd", e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="liquid_funds_usd">Available funds (USD)</Label>
            <Input
              id="liquid_funds_usd"
              type="number"
              min={0}
              value={values.liquid_funds_usd}
              onChange={(e) => update("liquid_funds_usd", e.target.value)}
            />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="primary_goal">Primary goal</Label>
            <Select
              value={values.primary_goal || null}
              onValueChange={(value) =>
                update("primary_goal", (value as ImmigrationGoal) ?? "")
              }
            >
              <SelectTrigger id="primary_goal" className="w-full">
                <SelectValue placeholder="What are you trying to do?" />
              </SelectTrigger>
              <SelectContent>
                {GOALS.map((goal) => (
                  <SelectItem key={goal.value} value={goal.value}>
                    {goal.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="target_country_id">Target country</Label>
            <Select
              value={values.target_country_id || null}
              onValueChange={(value) => update("target_country_id", value ?? "")}
            >
              <SelectTrigger id="target_country_id" className="w-full">
                <SelectValue placeholder="Where are you hoping to go?" />
              </SelectTrigger>
              <SelectContent>
                {countries.map((country) => (
                  <SelectItem key={country.id} value={country.id}>
                    {country.flag_emoji} {country.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : "Save profile"}
        </Button>
        {justSaved && !isSaving && (
          <span className="text-sm text-muted-foreground">Saved</span>
        )}
      </div>
    </form>
  )
}
