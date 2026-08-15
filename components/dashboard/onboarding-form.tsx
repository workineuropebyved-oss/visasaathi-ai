"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { createClient } from "@/lib/supabase/client"
import { advanceJourneyStage } from "@/lib/journey-advance"
import type { ImmigrationGoal } from "@/types/database"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"

const GOALS: { value: ImmigrationGoal; label: string }[] = [
  { value: "work", label: "Work abroad" },
  { value: "study", label: "Study abroad" },
  { value: "business", label: "Start a business" },
  { value: "permanent_residency", label: "Permanent residency" },
  { value: "family", label: "Join family" },
  { value: "exploring", label: "Still exploring" },
]

export interface OnboardingCountryOption {
  id: string
  name: string
  flag_emoji: string
}

export function OnboardingForm({
  fullName,
  primaryGoal,
  targetCountryId,
  countries,
}: {
  fullName: string
  primaryGoal: ImmigrationGoal | ""
  targetCountryId: string
  countries: OnboardingCountryOption[]
}) {
  const router = useRouter()
  const [name, setName] = useState(fullName)
  const [goal, setGoal] = useState<ImmigrationGoal | "">(primaryGoal)
  const [countryId, setCountryId] = useState(targetCountryId)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!name.trim() || !goal || !countryId) {
      setError("Please fill in your name, goal, and target country.")
      return
    }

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

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        full_name: name.trim(),
        primary_goal: goal,
        target_country_id: countryId,
      })
      .eq("id", user.id)

    if (updateError) {
      setError(updateError.message)
      setIsSaving(false)
      return
    }

    await advanceJourneyStage(supabase, {
      userId: user.id,
      currentStage: "welcome",
      completedStageKey: "welcome",
      nextStageKey: "goal",
    })
    await advanceJourneyStage(supabase, {
      userId: user.id,
      currentStage: "goal",
      completedStageKey: "goal",
      nextStageKey: "profile",
    })

    router.push("/dashboard")
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="grid gap-2">
        <Label htmlFor="name">What should we call you?</Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your first name is fine"
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="goal">What are you trying to do?</Label>
        <Select
          value={goal || null}
          onValueChange={(value) => setGoal((value as ImmigrationGoal) ?? "")}
        >
          <SelectTrigger id="goal" className="w-full">
            <SelectValue placeholder="Select your goal" />
          </SelectTrigger>
          <SelectContent>
            {GOALS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="country">Where are you hoping to go?</Label>
        <Select
          value={countryId || null}
          onValueChange={(value) => setCountryId(value ?? "")}
        >
          <SelectTrigger id="country" className="w-full">
            <SelectValue placeholder="Select a country" />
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

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" disabled={isSaving}>
        {isSaving ? "Saving…" : "Continue to my dashboard"}
      </Button>
    </form>
  )
}
