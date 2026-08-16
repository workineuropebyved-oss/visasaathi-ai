import Link from "next/link"
import { MapIcon } from "lucide-react"

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"

export interface RoadmapSummary {
  id: string
  title: string
  countryName: string | null
  pathwayName: string | null
  updatedAt: string
  progress: number
  milestoneCount: number
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" })
}

export function RoadmapListCard({ roadmap }: { roadmap: RoadmapSummary }) {
  return (
    <Link href={`/dashboard/roadmap/${roadmap.id}`}>
      <Card className="transition-colors hover:bg-muted/50">
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <MapIcon className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{roadmap.title}</span>
              </CardTitle>
              <CardDescription>
                Updated {formatDate(roadmap.updatedAt)}
              </CardDescription>
            </div>
            {roadmap.countryName && (
              <Badge variant="outline" className="shrink-0">
                {roadmap.countryName}
                {roadmap.pathwayName ? ` · ${roadmap.pathwayName}` : ""}
              </Badge>
            )}
          </div>
        </CardHeader>
        {roadmap.milestoneCount > 0 && (
          <div className="mt-1 px-(--card-spacing)">
            <Progress value={roadmap.progress}>
              <div className="flex w-full items-center justify-between text-xs text-muted-foreground">
                <span>{roadmap.milestoneCount} milestones</span>
                <span className="tabular-nums">{roadmap.progress}%</span>
              </div>
            </Progress>
          </div>
        )}
      </Card>
    </Link>
  )
}
