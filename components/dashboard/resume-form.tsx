"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { PlusIcon, PrinterIcon, TrashIcon } from "lucide-react"

import { createClient } from "@/lib/supabase/client"
import { createEmptyEducation, createEmptyWorkExperience } from "@/lib/resume"
import type { EducationEntry, WorkExperienceEntry } from "@/types/domain"
import { ResumePrintView } from "@/components/dashboard/resume-print-view"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Separator } from "@/components/ui/separator"

export interface ResumeFormData {
  id: string
  title: string
  countryName: string | null
  pathwayName: string | null
  fullName: string
  email: string
  phone: string
  location: string
  summary: string
  skills: string[]
  workExperience: WorkExperienceEntry[]
  education: EducationEntry[]
}

export function ResumeForm({ resume }: { resume: ResumeFormData }) {
  const router = useRouter()
  const [title, setTitle] = useState(resume.title)
  const [fullName, setFullName] = useState(resume.fullName)
  const [email, setEmail] = useState(resume.email)
  const [phone, setPhone] = useState(resume.phone)
  const [location, setLocation] = useState(resume.location)
  const [summary, setSummary] = useState(resume.summary)
  const [skillsText, setSkillsText] = useState(resume.skills.join(", "))
  const [workExperience, setWorkExperience] = useState(resume.workExperience)
  const [education, setEducation] = useState(resume.education)

  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)

  const skills = skillsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)

  function updateWorkExperience<K extends keyof WorkExperienceEntry>(
    id: string,
    key: K,
    value: WorkExperienceEntry[K]
  ) {
    setJustSaved(false)
    setWorkExperience((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, [key]: value } : entry))
    )
  }

  function updateEducation<K extends keyof EducationEntry>(
    id: string,
    key: K,
    value: EducationEntry[K]
  ) {
    setJustSaved(false)
    setEducation((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, [key]: value } : entry))
    )
  }

  async function handleSave() {
    setIsSaving(true)
    setError(null)

    const supabase = createClient()
    const { error: updateError } = await supabase
      .from("resumes")
      .update({
        title: title || "Untitled resume",
        full_name: fullName || null,
        email: email || null,
        phone: phone || null,
        location: location || null,
        summary: summary || null,
        skills,
        work_experience: workExperience,
        education,
      })
      .eq("id", resume.id)

    setIsSaving(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setJustSaved(true)
    router.refresh()
  }

  async function handleDelete() {
    if (!window.confirm("Delete this resume? This can't be undone.")) return

    setIsDeleting(true)
    setError(null)

    const supabase = createClient()
    const { error: deleteError } = await supabase
      .from("resumes")
      .delete()
      .eq("id", resume.id)

    if (deleteError) {
      setError(deleteError.message)
      setIsDeleting(false)
      return
    }

    router.push("/dashboard/resume")
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="print:hidden">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {resume.title}
            </h1>
            {resume.countryName && (
              <Badge variant="outline" className="mt-2">
                Tailored to {resume.countryName}
                {resume.pathwayName ? ` · ${resume.pathwayName}` : ""}
              </Badge>
            )}
          </div>
          <Button variant="outline" onClick={() => window.print()}>
            <PrinterIcon data-icon="inline-start" />
            Export PDF
          </Button>
        </div>

        <div className="mt-6 flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Resume title</CardTitle>
              <CardDescription>Shown only to you, on your resume list</CardDescription>
            </CardHeader>
            <CardContent>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact information</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="full_name">Full name</Label>
                <Input
                  id="full_name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  placeholder="City, Country"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Professional summary</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                rows={4}
                placeholder="A short paragraph introducing your experience and goals…"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Skills</CardTitle>
              <CardDescription>Separate with commas</CardDescription>
            </CardHeader>
            <CardContent>
              <Input
                placeholder="React, Project Management, SQL…"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Work experience</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {workExperience.map((entry, index) => (
                <div key={entry.id} className="flex flex-col gap-3">
                  {index > 0 && <Separator />}
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid flex-1 gap-3 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label>Company</Label>
                        <Input
                          value={entry.company}
                          onChange={(e) =>
                            updateWorkExperience(entry.id, "company", e.target.value)
                          }
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Title</Label>
                        <Input
                          value={entry.title}
                          onChange={(e) =>
                            updateWorkExperience(entry.id, "title", e.target.value)
                          }
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Location</Label>
                        <Input
                          value={entry.location}
                          onChange={(e) =>
                            updateWorkExperience(entry.id, "location", e.target.value)
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-2">
                          <Label>Start date</Label>
                          <Input
                            type="month"
                            value={entry.startDate}
                            onChange={(e) =>
                              updateWorkExperience(entry.id, "startDate", e.target.value)
                            }
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>End date</Label>
                          <Input
                            type="month"
                            disabled={entry.isCurrent}
                            value={entry.endDate}
                            onChange={(e) =>
                              updateWorkExperience(entry.id, "endDate", e.target.value)
                            }
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-2 grid gap-2">
                        <Label>Description</Label>
                        <Textarea
                          rows={3}
                          value={entry.description}
                          onChange={(e) =>
                            updateWorkExperience(entry.id, "description", e.target.value)
                          }
                        />
                      </div>
                      <label className="flex items-center gap-2 text-sm text-muted-foreground sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={entry.isCurrent}
                          onChange={(e) =>
                            updateWorkExperience(entry.id, "isCurrent", e.target.checked)
                          }
                        />
                        I currently work here
                      </label>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remove work experience"
                      onClick={() =>
                        setWorkExperience((prev) =>
                          prev.filter((e) => e.id !== entry.id)
                        )
                      }
                    >
                      <TrashIcon />
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                className="self-start"
                onClick={() =>
                  setWorkExperience((prev) => [...prev, createEmptyWorkExperience()])
                }
              >
                <PlusIcon data-icon="inline-start" />
                Add work experience
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Education</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {education.map((entry, index) => (
                <div key={entry.id} className="flex flex-col gap-3">
                  {index > 0 && <Separator />}
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid flex-1 gap-3 sm:grid-cols-2">
                      <div className="grid gap-2">
                        <Label>Institution</Label>
                        <Input
                          value={entry.institution}
                          onChange={(e) =>
                            updateEducation(entry.id, "institution", e.target.value)
                          }
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Degree</Label>
                        <Input
                          value={entry.degree}
                          onChange={(e) =>
                            updateEducation(entry.id, "degree", e.target.value)
                          }
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label>Field of study</Label>
                        <Input
                          value={entry.fieldOfStudy}
                          onChange={(e) =>
                            updateEducation(entry.id, "fieldOfStudy", e.target.value)
                          }
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-2">
                          <Label>Start date</Label>
                          <Input
                            type="month"
                            value={entry.startDate}
                            onChange={(e) =>
                              updateEducation(entry.id, "startDate", e.target.value)
                            }
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label>End date</Label>
                          <Input
                            type="month"
                            value={entry.endDate}
                            onChange={(e) =>
                              updateEducation(entry.id, "endDate", e.target.value)
                            }
                          />
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remove education"
                      onClick={() =>
                        setEducation((prev) => prev.filter((e) => e.id !== entry.id))
                      }
                    >
                      <TrashIcon />
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                variant="outline"
                className="self-start"
                onClick={() => setEducation((prev) => [...prev, createEmptyEducation()])}
              >
                <PlusIcon data-icon="inline-start" />
                Add education
              </Button>
            </CardContent>
          </Card>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? "Saving…" : "Save resume"}
              </Button>
              {justSaved && !isSaving && (
                <span className="text-sm text-muted-foreground">Saved</span>
              )}
            </div>
            <Button
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              <TrashIcon data-icon="inline-start" />
              {isDeleting ? "Deleting…" : "Delete resume"}
            </Button>
          </div>
        </div>
      </div>

      <div className="hidden print:block">
        <ResumePrintView
          fullName={fullName}
          email={email}
          phone={phone}
          location={location}
          summary={summary}
          skills={skills}
          workExperience={workExperience}
          education={education}
        />
      </div>
    </div>
  )
}
