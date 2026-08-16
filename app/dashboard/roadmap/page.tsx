import type { Metadata } from "next"
import Link from "next/link"
import { PlusIcon, MapIcon } from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { calculateProgress } from "@/lib/roadmap"
import { RoadmapListCard } from "@/components/dashboard/roadmap-list-card"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"

export const metadata: Metadata = {
  title: "Career Roadmap",
}

interface RoadmapRow {
  id: string
  title: string
  country_name: string | null
  pathway_name: string | null
  updated_at: string
  roadmap_milestones: { is_complete: boolean }[]
}

export default async function RoadmapListPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: roadmaps } = await supabase
    .from("career_roadmaps")
    .select(
      "id, title, country_name, pathway_name, updated_at, roadmap_milestones(is_complete)"
    )
    .eq("user_id", user!.id)
    .order("updated_at", { ascending: false })

  const rows = (roadmaps ?? []) as unknown as RoadmapRow[]

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Career Roadmap
          </h1>
          <p className="mt-1 text-muted-foreground">
            A step-by-step plan from skill gaps to visa filing, tailored to
            your target country.
          </p>
        </div>
        <Button render={<Link href="/dashboard/roadmap/new" />}>
          <PlusIcon data-icon="inline-start" />
          New roadmap
        </Button>
      </div>

      {rows.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {rows.map((roadmap) => (
            <RoadmapListCard
              key={roadmap.id}
              roadmap={{
                id: roadmap.id,
                title: roadmap.title,
                countryName: roadmap.country_name,
                pathwayName: roadmap.pathway_name,
                updatedAt: roadmap.updated_at,
                progress: calculateProgress(
                  roadmap.roadmap_milestones.map((m) => ({
                    isComplete: m.is_complete,
                  }))
                ),
                milestoneCount: roadmap.roadmap_milestones.length,
              }}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader className="items-center text-center">
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <MapIcon className="size-5" />
            </span>
            <CardTitle className="mt-2">No roadmaps yet</CardTitle>
            <CardDescription>
              Create one tailored to a country recommendation, or start
              generic.
            </CardDescription>
            <Button className="mt-4" render={<Link href="/dashboard/roadmap/new" />}>
              <PlusIcon data-icon="inline-start" />
              New roadmap
            </Button>
          </CardHeader>
        </Card>
      )}
    </div>
  )
}
