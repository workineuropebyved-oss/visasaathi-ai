import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { createClient } from "@/lib/supabase/server"
import { RoadmapEditor } from "@/components/dashboard/roadmap-editor"

export const metadata: Metadata = {
  title: "Edit Roadmap",
}

export default async function RoadmapEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: roadmap } = await supabase
    .from("career_roadmaps")
    .select("*")
    .eq("id", id)
    .eq("user_id", user!.id)
    .single()

  if (!roadmap) {
    notFound()
  }

  const { data: milestones } = await supabase
    .from("roadmap_milestones")
    .select("*")
    .eq("roadmap_id", id)
    .order("sort_order")

  return (
    <RoadmapEditor
      roadmap={{
        id: roadmap.id,
        title: roadmap.title,
        countryName: roadmap.country_name,
        pathwayName: roadmap.pathway_name,
      }}
      initialMilestones={(milestones ?? []).map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description ?? "",
        category: m.category,
        targetDate: m.target_date ?? "",
        isComplete: m.is_complete,
        sortOrder: m.sort_order,
      }))}
    />
  )
}
