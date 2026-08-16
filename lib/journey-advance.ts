import type { SupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/types/database"
import type { ActiveStageKey } from "@/lib/journey"

/**
 * Records a stage as completed for a user and, if they were still on that
 * stage, advances profiles.journey_stage to the next one. Safe to call
 * repeatedly for the same stage (the unique constraint on
 * user_journey_progress makes the insert a no-op on repeat calls), and
 * never regresses a user who has already moved past completedStageKey.
 */
export async function advanceJourneyStage(
  supabase: SupabaseClient<Database>,
  params: {
    userId: string
    currentStage: string
    completedStageKey: ActiveStageKey
    nextStageKey: string
  }
): Promise<void> {
  const { userId, currentStage, completedStageKey, nextStageKey } = params

  const { error: progressError } = await supabase
    .from("user_journey_progress")
    .upsert(
      { user_id: userId, stage_key: completedStageKey },
      { onConflict: "user_id,stage_key", ignoreDuplicates: true }
    )

  if (progressError) {
    console.error("advanceJourneyStage: failed to record progress", progressError)
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("journey_completed_at")
    .eq("id", userId)
    .single()

  const completedAt = {
    ...((profile?.journey_completed_at as Record<string, string>) ?? {}),
    [completedStageKey]: new Date().toISOString(),
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({
      journey_completed_at: completedAt,
      ...(currentStage === completedStageKey
        ? { journey_stage: nextStageKey }
        : {}),
    })
    .eq("id", userId)

  if (updateError) {
    console.error("advanceJourneyStage: failed to update profile", updateError)
  }
}
