import Link from "next/link"
import { FileTextIcon } from "lucide-react"

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

export interface ResumeSummary {
  id: string
  title: string
  countryName: string | null
  pathwayName: string | null
  updatedAt: string
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" })
}

export function ResumeListCard({ resume }: { resume: ResumeSummary }) {
  return (
    <Link href={`/dashboard/resume/${resume.id}`}>
      <Card className="transition-colors hover:bg-muted/50">
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{resume.title}</span>
              </CardTitle>
              <CardDescription>
                Updated {formatDate(resume.updatedAt)}
              </CardDescription>
            </div>
            {resume.countryName && (
              <Badge variant="outline" className="shrink-0">
                {resume.countryName}
                {resume.pathwayName ? ` · ${resume.pathwayName}` : ""}
              </Badge>
            )}
          </div>
        </CardHeader>
      </Card>
    </Link>
  )
}
