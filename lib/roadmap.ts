import type { RoadmapMilestoneCategory } from "@/types/database"

export interface MilestoneDraft {
  title: string
  description: string | null
  category: RoadmapMilestoneCategory
  sortOrder: number
}

const STANDARD_MILESTONES: Omit<MilestoneDraft, "sortOrder">[] = [
  {
    title: "Gather required documents",
    description:
      "Collect ID, proof of funds, education credentials, and any other pathway-specific documents.",
    category: "documents",
  },
  {
    title: "Submit visa application",
    description: null,
    category: "application",
  },
  {
    title: "Attend biometrics or interview (if required)",
    description: null,
    category: "application",
  },
  {
    title: "Await a decision",
    description: null,
    category: "decision",
  },
  {
    title: "Book travel and arrange housing",
    description: null,
    category: "travel",
  },
  {
    title: "Complete arrival tasks (bank account, ID registration, local address)",
    description: null,
    category: "settlement",
  },
]

/**
 * Turns a recommendation's next-steps (skill gaps: funds, education,
 * language, etc.) into early milestones, followed by a standard
 * visa-journey template. Pure — the caller persists the result.
 */
export function buildRoadmapMilestones(
  nextSteps: string[],
  pathwayName: string
): MilestoneDraft[] {
  let order = 0

  const skillGapMilestones: MilestoneDraft[] = nextSteps.map((step) => ({
    title: step,
    description: null,
    category: "skill_gap",
    sortOrder: order++,
  }))

  const documentsIntro: MilestoneDraft = {
    ...STANDARD_MILESTONES[0],
    title: `Gather required documents for ${pathwayName}`,
    sortOrder: order++,
  }

  const templateMilestones: MilestoneDraft[] = [
    documentsIntro,
    ...STANDARD_MILESTONES.slice(1).map((m) => ({ ...m, sortOrder: order++ })),
  ]

  return [...skillGapMilestones, ...templateMilestones]
}

export interface ProgressInput {
  isComplete: boolean
}

export function calculateProgress(milestones: ProgressInput[]): number {
  if (milestones.length === 0) return 0
  const completed = milestones.filter((m) => m.isComplete).length
  return Math.round((completed / milestones.length) * 100)
}

export type MilestoneStatus = "overdue" | "upcoming" | "complete" | "none"

export interface StatusInput {
  isComplete: boolean
  targetDate: string | null
}

/** Drives the in-app "reminder" flagging — no notifications, just visual status. */
export function getMilestoneStatus(milestone: StatusInput): MilestoneStatus {
  if (milestone.isComplete) return "complete"
  if (!milestone.targetDate) return "none"

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(milestone.targetDate)

  return target < today ? "overdue" : "upcoming"
}
