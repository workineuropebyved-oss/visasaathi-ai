import type { EducationEntry, WorkExperienceEntry } from "@/types/domain"

function generateId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2)
}

export function createEmptyWorkExperience(): WorkExperienceEntry {
  return {
    id: generateId(),
    company: "",
    title: "",
    location: "",
    startDate: "",
    endDate: "",
    isCurrent: false,
    description: "",
  }
}

export function createEmptyEducation(): EducationEntry {
  return {
    id: generateId(),
    institution: "",
    degree: "",
    fieldOfStudy: "",
    startDate: "",
    endDate: "",
  }
}

function formatMonth(value: string): string {
  if (!value) return ""
  const [year, month] = value.split("-")
  const date = new Date(Number(year), Number(month) - 1, 1)
  return date.toLocaleDateString(undefined, { month: "short", year: "numeric" })
}

export function formatDateRange(
  startDate: string,
  endDate: string,
  isCurrent?: boolean
): string {
  const start = formatMonth(startDate)
  const end = isCurrent ? "Present" : formatMonth(endDate)
  if (!start && !end) return ""
  if (start && end) return `${start} – ${end}`
  return start || end
}
