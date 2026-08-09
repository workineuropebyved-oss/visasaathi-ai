import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { createClient } from "@/lib/supabase/server"
import { ResumeForm } from "@/components/dashboard/resume-form"
import type { EducationEntry, WorkExperienceEntry } from "@/types/domain"

export const metadata: Metadata = {
  title: "Edit Resume",
}

export default async function ResumeEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: resume } = await supabase
    .from("resumes")
    .select("*")
    .eq("id", id)
    .eq("user_id", user!.id)
    .single()

  if (!resume) {
    notFound()
  }

  return (
    <ResumeForm
      resume={{
        id: resume.id,
        title: resume.title,
        countryName: resume.country_name,
        pathwayName: resume.pathway_name,
        fullName: resume.full_name ?? "",
        email: resume.email ?? "",
        phone: resume.phone ?? "",
        location: resume.location ?? "",
        summary: resume.summary ?? "",
        skills: Array.isArray(resume.skills) ? (resume.skills as string[]) : [],
        workExperience: Array.isArray(resume.work_experience)
          ? (resume.work_experience as WorkExperienceEntry[])
          : [],
        education: Array.isArray(resume.education)
          ? (resume.education as EducationEntry[])
          : [],
      }}
    />
  )
}
