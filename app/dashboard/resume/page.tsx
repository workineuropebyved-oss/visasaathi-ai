import type { Metadata } from "next"
import Link from "next/link"
import { PlusIcon, FileTextIcon } from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { ResumeListCard } from "@/components/dashboard/resume-list-card"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"

export const metadata: Metadata = {
  title: "Resumes",
}

export default async function ResumeListPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: resumes } = await supabase
    .from("resumes")
    .select("id, title, country_name, pathway_name, updated_at")
    .eq("user_id", user!.id)
    .order("updated_at", { ascending: false })

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Resumes</h1>
          <p className="mt-1 text-muted-foreground">
            Build a resume tailored to your target country and pathway.
          </p>
        </div>
        <Button render={<Link href="/dashboard/resume/new" />}>
          <PlusIcon data-icon="inline-start" />
          New resume
        </Button>
      </div>

      {resumes && resumes.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {resumes.map((resume) => (
            <ResumeListCard
              key={resume.id}
              resume={{
                id: resume.id,
                title: resume.title,
                countryName: resume.country_name,
                pathwayName: resume.pathway_name,
                updatedAt: resume.updated_at,
              }}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader className="items-center text-center">
            <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileTextIcon className="size-5" />
            </span>
            <CardTitle className="mt-2">No resumes yet</CardTitle>
            <CardDescription>
              Create one tailored to a country recommendation, or start from
              scratch.
            </CardDescription>
            <Button className="mt-4" render={<Link href="/dashboard/resume/new" />}>
              <PlusIcon data-icon="inline-start" />
              New resume
            </Button>
          </CardHeader>
        </Card>
      )}
    </div>
  )
}
