import { formatDateRange } from "@/lib/resume"
import type { EducationEntry, WorkExperienceEntry } from "@/types/domain"

export interface ResumePrintViewProps {
  fullName: string
  email: string
  phone: string
  location: string
  summary: string
  skills: string[]
  workExperience: WorkExperienceEntry[]
  education: EducationEntry[]
}

/** Presentational only — the clean layout that prints when Export PDF is clicked. */
export function ResumePrintView({
  fullName,
  email,
  phone,
  location,
  summary,
  skills,
  workExperience,
  education,
}: ResumePrintViewProps) {
  const contactLine = [email, phone, location].filter(Boolean).join(" · ")

  return (
    <div className="mx-auto max-w-2xl font-sans text-neutral-900">
      <header className="border-b border-neutral-300 pb-3">
        <h1 className="text-2xl font-semibold">{fullName || "Your Name"}</h1>
        {contactLine && <p className="mt-1 text-sm text-neutral-600">{contactLine}</p>}
      </header>

      {summary && (
        <section className="mt-4">
          <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
            Summary
          </h2>
          <p className="mt-1 text-sm">{summary}</p>
        </section>
      )}

      {skills.length > 0 && (
        <section className="mt-4">
          <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
            Skills
          </h2>
          <p className="mt-1 text-sm">{skills.join(" · ")}</p>
        </section>
      )}

      {workExperience.length > 0 && (
        <section className="mt-4">
          <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
            Work Experience
          </h2>
          <div className="mt-2 flex flex-col gap-3">
            {workExperience.map((entry) => (
              <div key={entry.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-medium">
                    {entry.title || "Title"}
                    {entry.company ? `, ${entry.company}` : ""}
                  </p>
                  <p className="shrink-0 text-xs text-neutral-500">
                    {formatDateRange(entry.startDate, entry.endDate, entry.isCurrent)}
                  </p>
                </div>
                {entry.location && (
                  <p className="text-xs text-neutral-500">{entry.location}</p>
                )}
                {entry.description && (
                  <p className="mt-1 text-sm whitespace-pre-line">{entry.description}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {education.length > 0 && (
        <section className="mt-4">
          <h2 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
            Education
          </h2>
          <div className="mt-2 flex flex-col gap-3">
            {education.map((entry) => (
              <div key={entry.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-medium">
                    {entry.degree || "Degree"}
                    {entry.fieldOfStudy ? `, ${entry.fieldOfStudy}` : ""}
                  </p>
                  <p className="shrink-0 text-xs text-neutral-500">
                    {formatDateRange(entry.startDate, entry.endDate)}
                  </p>
                </div>
                {entry.institution && (
                  <p className="text-xs text-neutral-500">{entry.institution}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
