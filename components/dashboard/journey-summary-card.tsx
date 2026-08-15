import { Card, CardContent } from "@/components/ui/card"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"

export function JourneySummaryCard({
  goalLabel,
  targetCountryName,
  targetCountryFlag,
  profileCompletionPercent,
  missingFields,
}: {
  goalLabel: string | null
  targetCountryName: string | null
  targetCountryFlag: string | null
  profileCompletionPercent: number
  missingFields: string[]
}) {
  return (
    <Card>
      <CardContent className="grid gap-6 pt-6 sm:grid-cols-2">
        <div>
          <h3 className="text-xs font-medium text-muted-foreground">
            Your goal
          </h3>
          <p className="mt-1 text-sm font-medium">
            {targetCountryFlag ?? "🌍"} {targetCountryName ?? "Not set yet"}
          </p>
          <p className="text-sm text-muted-foreground">
            {goalLabel ?? "Goal not set yet"}
          </p>
        </div>
        <div>
          <Progress value={profileCompletionPercent}>
            <div className="flex items-center justify-between">
              <ProgressLabel className="text-xs font-medium text-muted-foreground">
                Profile completion
              </ProgressLabel>
              <ProgressValue />
            </div>
          </Progress>
          {missingFields.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              Still missing: {missingFields.join(", ")}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
