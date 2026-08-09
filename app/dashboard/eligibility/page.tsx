import type { Metadata } from "next"

import { createClient } from "@/lib/supabase/server"
import { EligibilityChecker } from "@/components/dashboard/eligibility-checker"
import type { PathwayWithCriteria } from "@/types/domain"

export const metadata: Metadata = {
  title: "Eligibility Check",
}

export default async function EligibilityPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [{ data: profile }, { data: pathways }, { data: recentChecks }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user!.id).single(),
      supabase
        .from("visa_pathways")
        .select("*, countries(*), eligibility_criteria(*)")
        .eq("is_active", true)
        .order("name"),
      supabase
        .from("eligibility_checks")
        .select("id, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(5),
    ])

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Eligibility Check
        </h1>
        <p className="mt-1 text-muted-foreground">
          See which visa pathways you currently qualify for, ranked by match
          strength.
        </p>
      </div>

      <EligibilityChecker
        profile={profile}
        pathways={(pathways ?? []) as PathwayWithCriteria[]}
        recentChecks={recentChecks ?? []}
      />
    </div>
  )
}
