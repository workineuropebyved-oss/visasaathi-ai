"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { createClient } from "@/lib/supabase/client"
import { buildRoadmapMilestones } from "@/lib/roadmap"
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

export interface RoadmapRecommendationOption {
  id: string
  countryName: string
  countryFlag: string
  pathwayName: string
  matchScore: number
  nextSteps: string[]
}

const NO_TARGET = "none"

export function NewRoadmapForm({
  recommendations,
  preselectedId,
}: {
  recommendations: RoadmapRecommendationOption[]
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

    const { data: roadmap, error: insertError } = await supabase
      .from("career_roadmaps")
      .insert({
        user_id: user.id,
        recommendation_id: chosen?.id ?? null,
        country_name: chosen?.countryName ?? null,
        pathway_name: chosen?.pathwayName ?? null,
        title: chosen
          ? `${chosen.pathwayName} — ${chosen.countryName}`
          : "My Roadmap",
      })
      .select("id")
      .single()

    if (insertError || !roadmap) {
      setError(insertError?.message ?? "Could not create roadmap.")
      setIsCreating(false)
      return
    }

    const milestones = buildRoadmapMilestones(
      chosen?.nextSteps ?? [],
      chosen?.pathwayName ?? "your target pathway"
    )

    const { error: milestonesError } = await supabase
      .from("roadmap_milestones")
      .insert(
        milestones.map((m) => ({
          roadmap_id: roadmap.id,
          title: m.title,
          description: m.description,
          category: m.category,
          sort_order: m.sortOrder,
        }))
      )

    if (milestonesError) {
      setError(milestonesError.message)
      setIsCreating(false)
      return
    }

    router.push(`/dashboard/roadmap/${roadmap.id}`)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Target country</CardTitle>
        <CardDescription>
          {recommendations.length > 0
            ? "Pick a saved recommendation to seed your roadmap with its skill-gap next steps, or go generic."
            : "You don't have any saved recommendations yet — you can still start a generic roadmap."}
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
                  No specific target (generic roadmap)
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
            {isCreating ? "Creating…" : "Create roadmap"}
          </Button>
          <Button variant="ghost" render={<Link href="/dashboard/roadmap" />}>
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
