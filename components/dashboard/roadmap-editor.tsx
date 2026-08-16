"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { PlusIcon, TrashIcon } from "lucide-react"

import { createClient } from "@/lib/supabase/client"
import { calculateProgress, getMilestoneStatus } from "@/lib/roadmap"
import type { RoadmapMilestoneCategory } from "@/types/database"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"

export interface RoadmapMilestoneState {
  id: string
  title: string
  description: string
  category: RoadmapMilestoneCategory
  targetDate: string
  isComplete: boolean
  sortOrder: number
}

export interface RoadmapEditorData {
  id: string
  title: string
  countryName: string | null
  pathwayName: string | null
}

const CATEGORY_LABELS: Record<RoadmapMilestoneCategory, string> = {
  skill_gap: "Skill gap",
  documents: "Documents",
  application: "Application",
  decision: "Decision",
  travel: "Travel",
  settlement: "Settlement",
  other: "Other",
}

const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS) as [
  RoadmapMilestoneCategory,
  string,
][]

export function RoadmapEditor({
  roadmap,
  initialMilestones,
}: {
  roadmap: RoadmapEditorData
  initialMilestones: RoadmapMilestoneState[]
}) {
  const router = useRouter()
  const [title, setTitle] = useState(roadmap.title)
  const [milestones, setMilestones] = useState(initialMilestones)
  const [error, setError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const [newTitle, setNewTitle] = useState("")
  const [newCategory, setNewCategory] =
    useState<RoadmapMilestoneCategory>("other")
  const [newDate, setNewDate] = useState("")
  const [isAdding, setIsAdding] = useState(false)

  const progress = calculateProgress(milestones)
  const completedCount = milestones.filter((m) => m.isComplete).length

  function updateLocal<K extends keyof RoadmapMilestoneState>(
    id: string,
    key: K,
    value: RoadmapMilestoneState[K]
  ) {
    setMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, [key]: value } : m))
    )
  }

  async function persist(
    id: string,
    updates: {
      title?: string
      description?: string | null
      category?: RoadmapMilestoneCategory
      target_date?: string | null
      is_complete?: boolean
    }
  ) {
    const supabase = createClient()
    const { error: updateError } = await supabase
      .from("roadmap_milestones")
      .update(updates)
      .eq("id", id)

    if (updateError) setError(updateError.message)
  }

  async function handleToggleComplete(id: string, isComplete: boolean) {
    updateLocal(id, "isComplete", isComplete)
    await persist(id, { is_complete: isComplete })
  }

  async function handleDateChange(id: string, value: string) {
    updateLocal(id, "targetDate", value)
    await persist(id, { target_date: value || null })
  }

  async function handleDeleteMilestone(id: string) {
    setMilestones((prev) => prev.filter((m) => m.id !== id))
    const supabase = createClient()
    await supabase.from("roadmap_milestones").delete().eq("id", id)
  }

  async function handleTitleBlur() {
    const supabase = createClient()
    await supabase
      .from("career_roadmaps")
      .update({ title: title || "Untitled roadmap" })
      .eq("id", roadmap.id)
  }

  async function handleAddMilestone() {
    if (!newTitle.trim()) return

    setIsAdding(true)
    setError(null)

    const maxSortOrder = milestones.reduce(
      (max, m) => Math.max(max, m.sortOrder),
      -1
    )

    const supabase = createClient()
    const { data, error: insertError } = await supabase
      .from("roadmap_milestones")
      .insert({
        roadmap_id: roadmap.id,
        title: newTitle.trim(),
        category: newCategory,
        target_date: newDate || null,
        sort_order: maxSortOrder + 1,
      })
      .select("*")
      .single()

    setIsAdding(false)

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not add milestone.")
      return
    }

    setMilestones((prev) => [
      ...prev,
      {
        id: data.id,
        title: data.title,
        description: data.description ?? "",
        category: data.category,
        targetDate: data.target_date ?? "",
        isComplete: data.is_complete,
        sortOrder: data.sort_order,
      },
    ])
    setNewTitle("")
    setNewCategory("other")
    setNewDate("")
  }

  async function handleDeleteRoadmap() {
    if (!window.confirm("Delete this roadmap and all its milestones? This can't be undone.")) {
      return
    }

    setIsDeleting(true)
    const supabase = createClient()
    const { error: deleteError } = await supabase
      .from("career_roadmaps")
      .delete()
      .eq("id", roadmap.id)

    if (deleteError) {
      setError(deleteError.message)
      setIsDeleting(false)
      return
    }

    router.push("/dashboard/roadmap")
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleTitleBlur}
            className="h-auto border-none px-0 text-2xl font-semibold tracking-tight shadow-none focus-visible:ring-0"
          />
          {roadmap.countryName && (
            <Badge variant="outline" className="mt-2">
              {roadmap.countryName}
              {roadmap.pathwayName ? ` · ${roadmap.pathwayName}` : ""}
            </Badge>
          )}
        </div>
        <Button
          variant="ghost"
          className="text-destructive hover:text-destructive"
          onClick={handleDeleteRoadmap}
          disabled={isDeleting}
        >
          <TrashIcon data-icon="inline-start" />
          {isDeleting ? "Deleting…" : "Delete roadmap"}
        </Button>
      </div>

      <Card>
        <CardContent>
          <Progress value={progress}>
            <div className="flex w-full items-center justify-between text-sm">
              <span className="font-medium">
                {completedCount} of {milestones.length} milestones complete
              </span>
              <span className="font-medium tabular-nums">{progress}%</span>
            </div>
          </Progress>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="flex flex-col gap-4">
          {milestones.map((milestone, index) => {
            const status = getMilestoneStatus(milestone)

            return (
              <div key={milestone.id} className="flex flex-col gap-2">
                {index > 0 && <Separator />}
                <div className="flex items-start gap-3">
                  <Checkbox
                    className="mt-1"
                    checked={milestone.isComplete}
                    onCheckedChange={(checked) =>
                      handleToggleComplete(milestone.id, checked)
                    }
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">
                        {CATEGORY_LABELS[milestone.category]}
                      </Badge>
                      {status === "overdue" && (
                        <Badge variant="destructive">Overdue</Badge>
                      )}
                      {status === "upcoming" && (
                        <Badge variant="secondary">Upcoming</Badge>
                      )}
                    </div>
                    <Input
                      value={milestone.title}
                      onChange={(e) =>
                        updateLocal(milestone.id, "title", e.target.value)
                      }
                      onBlur={() =>
                        persist(milestone.id, { title: milestone.title })
                      }
                      className={
                        milestone.isComplete
                          ? "mt-1.5 h-auto border-none px-0 text-sm text-muted-foreground line-through shadow-none focus-visible:ring-0"
                          : "mt-1.5 h-auto border-none px-0 text-sm shadow-none focus-visible:ring-0"
                      }
                    />
                    <div className="mt-1.5 flex items-center gap-2">
                      <Label className="text-xs text-muted-foreground">
                        Target date
                      </Label>
                      <Input
                        type="date"
                        value={milestone.targetDate}
                        onChange={(e) =>
                          handleDateChange(milestone.id, e.target.value)
                        }
                        className="h-7 w-auto text-xs"
                      />
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove milestone"
                    onClick={() => handleDeleteMilestone(milestone.id)}
                  >
                    <TrashIcon />
                  </Button>
                </div>
              </div>
            )
          })}

          {milestones.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No milestones yet — add one below.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add a milestone</CardTitle>
          <CardDescription>
            For anything specific to your situation not already covered
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="grid flex-1 gap-2">
            <Label htmlFor="new-milestone-title">Title</Label>
            <Input
              id="new-milestone-title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Get documents translated"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new-milestone-category">Category</Label>
            <Select
              value={newCategory}
              onValueChange={(value) =>
                setNewCategory((value as RoadmapMilestoneCategory) ?? "other")
              }
            >
              <SelectTrigger id="new-milestone-category" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORY_OPTIONS.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="new-milestone-date">Target date</Label>
            <Input
              id="new-milestone-date"
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-40"
            />
          </div>
          <Button
            onClick={handleAddMilestone}
            disabled={isAdding || !newTitle.trim()}
          >
            <PlusIcon data-icon="inline-start" />
            Add
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
