"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { createClient } from "@/lib/supabase/client"
import { advanceJourneyStage } from "@/lib/journey-advance"
import { Button } from "@/components/ui/button"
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

export interface RecommendationOption {
  id: string
  countryName: string
  countryFlag: string
  pathwayName: string
  matchScore: number
}

const NO_TARGET = "none"

export function NewResumeForm({
  fullName,
  userEmail,
  journeyStage,
  recommendations,
  preselectedId,
}: {
  fullName: string
  userEmail: string
  journeyStage: string
  recommendations: RecommendationOption[]
  preselectedId?: string
}) {
  const router = useRouter()
  const [selectedId, setSelectedId] = useState<string>(
    (preselectedId && recommendations.some((r) => r.id === preselectedId)
      ? preselectedId
      : recommendations[0]?.id) ?? NO_TARGET
  )
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleCreate() {
    setIsCreating(true)
    setError(null)

    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setError("Your session expired. Please log in again.")
      setIsCreating(false)
      return
    }

    const chosen = recommendations.find((r) => r.id === selectedId)

    const { data, error: insertError } = await supabase
      .from("resumes")
      .insert({
        user_id: user.id,
        recommendation_id: chosen?.id ?? null,
        country_name: chosen?.countryName ?? null,
        pathway_name: chosen?.pathwayName ?? null,
        title: chosen
          ? `${chosen.pathwayName} — ${chosen.countryName}`
          : "My Resume",
        full_name: fullName || null,
        email: userEmail || null,
      })
      .select("id")
      .single()

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not create resume.")
      setIsCreating(false)
      return
    }

    if (journeyStage === "resume") {
      await advanceJourneyStage(supabase, {
        userId: user.id,
        currentStage: "resume",
        completedStageKey: "resume",
        nextStageKey: "cover_letter",
      })
    }

    router.push(`/dashboard/resume/${data.id}`)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Target country</CardTitle>
        <CardDescription>
          {recommendations.length > 0
            ? "Pick a saved recommendation to tailor this resume to, or go generic."
            : "You don't have any saved recommendations yet — you can still start a generic resume."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {recommendations.length > 0 && (
          <div className="grid gap-2">
            <Label htmlFor="target">Target</Label>
            <Select
              value={selectedId}
              onValueChange={(value) => setSelectedId(value ?? NO_TARGET)}
            >
              <SelectTrigger id="target" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {recommendations.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.countryFlag} {r.countryName} — {r.pathwayName} (
                    {r.matchScore}% match)
                  </SelectItem>
                ))}
                <SelectItem value={NO_TARGET}>
                  No specific target (generic resume)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex items-center gap-3">
          <Button onClick={handleCreate} disabled={isCreating}>
            {isCreating ? "Creating…" : "Create resume"}
          </Button>
          <Button variant="ghost" render={<Link href="/dashboard/resume" />}>
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
