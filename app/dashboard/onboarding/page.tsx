import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { createClient } from "@/lib/supabase/server"
import { OnboardingForm } from "@/components/dashboard/onboarding-form"

export const metadata: Metadata = {
  title: "Welcome",
}

export default async function OnboardingPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [{ data: profile }, { data: countries }] = await Promise.all([
    supabase
      .from("profiles")
      .select("journey_stage, full_name, primary_goal, target_country_id")
      .eq("id", user!.id)
      .single(),
    supabase
      .from("countries")
      .select("id, name, flag_emoji")
      .eq("is_active", true)
      .order("name"),
  ])

  if (profile && profile.journey_stage !== "welcome" && profile.journey_stage !== "goal") {
    redirect("/dashboard")
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-8">
      <div className="text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome to VisaSaathi 👋
        </h1>
        <p className="mt-2 text-muted-foreground">
          Two quick questions so your AI coach can guide you.
        </p>
      </div>

      <OnboardingForm
        fullName={profile?.full_name ?? ""}
        primaryGoal={profile?.primary_goal ?? ""}
        targetCountryId={profile?.target_country_id ?? ""}
        countries={countries ?? []}
      />
    </div>
  )
}
