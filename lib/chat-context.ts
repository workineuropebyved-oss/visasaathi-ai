import type { Database } from "@/types/database"

type Profile = Database["public"]["Tables"]["profiles"]["Row"]

export interface PathwaySummary {
  name: string
  category: string
  summary: string | null
  processing_time_min_months: number | null
  processing_time_max_months: number | null
  salary_min_usd: number | null
  salary_max_usd: number | null
  countries: { name: string } | null
}

function formatProfileSummary(profile: Profile | null): string {
  if (!profile) return "No profile information available yet."

  const facts: string[] = []
  if (profile.nationality) facts.push(`nationality: ${profile.nationality}`)
  if (profile.highest_education)
    facts.push(`education: ${profile.highest_education}`)
  if (profile.years_work_experience != null)
    facts.push(`${profile.years_work_experience} years of work experience`)
  if (profile.occupation) facts.push(`occupation: ${profile.occupation}`)
  if (profile.english_proficiency_score != null)
    facts.push(
      `English proficiency score: ${profile.english_proficiency_score}`
    )
  if (profile.liquid_funds_usd != null)
    facts.push(`available funds: $${profile.liquid_funds_usd} USD`)
  if (profile.primary_goal)
    facts.push(`primary goal: ${profile.primary_goal.replace("_", " ")}`)

  return facts.length > 0 ? facts.join("; ") : "No profile information available yet."
}

function formatPathwaySummaries(pathways: PathwaySummary[]): string {
  if (pathways.length === 0) return "No pathway data available."

  return pathways
    .map((p) => {
      const salary =
        p.salary_min_usd != null && p.salary_max_usd != null
          ? `$${p.salary_min_usd}-${p.salary_max_usd} USD/yr`
          : "not available"
      const processing =
        p.processing_time_min_months != null &&
        p.processing_time_max_months != null
          ? `${p.processing_time_min_months}-${p.processing_time_max_months} months`
          : "varies"
      return `- ${p.countries?.name ?? "Unknown country"}: ${p.name} (${p.category}) — ${p.summary ?? "no summary"}. Typical salary: ${salary}. Typical processing time: ${processing}.`
    })
    .join("\n")
}

/**
 * Assembles the system instruction for the AI Immigration Chat, grounding
 * it in VisaSaathi's own visa pathway data and the user's profile rather
 * than letting the model answer from general/uncited knowledge alone.
 */
export function buildSystemPrompt(
  profile: Profile | null,
  pathways: PathwaySummary[]
): string {
  return `You are the VisaSaathi AI Immigration Advisor, embedded in the VisaSaathi AI app, which helps people plan working, studying, or relocating abroad.

Ground your answers in the visa pathway data below, which comes from VisaSaathi's own database. This reference data (salary ranges, processing times, eligibility thresholds) is illustrative and may not reflect current official rules. Always tell the user to verify specific numbers against the destination country's official government immigration website before relying on them for a real application — do not present these figures as guaranteed or official.

Known visa pathways:
${formatPathwaySummaries(pathways)}

The user's profile: ${formatProfileSummary(profile)}

Be concise, practical, and encouraging. Reference the user's own profile and the pathways above when relevant. If asked about something outside immigration, career planning, or this app's features, politely redirect to what you can help with. Do not give legal advice — recommend a licensed immigration lawyer or consultant for anything legally binding.`
}
