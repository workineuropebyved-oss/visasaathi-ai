import { CheckIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Progress } from "@/components/ui/progress"

export interface JourneyStageSummary {
  key: string
  short_label: string
}

export function JourneyProgress({
  stages,
  currentKey,
  completedKeys,
}: {
  stages: JourneyStageSummary[]
  currentKey: string
  completedKeys: string[]
}) {
  const currentIndex = stages.findIndex((stage) => stage.key === currentKey)
  const stepNumber = currentIndex === -1 ? stages.length : currentIndex + 1
  const percent =
    stages.length === 0 ? 100 : Math.round((stepNumber / stages.length) * 100)
  const currentLabel = stages[currentIndex]?.short_label ?? "All caught up"

  return (
    <div>
      <div className="sm:hidden">
        <p className="text-sm font-medium">
          Step {stepNumber} of {stages.length} · {currentLabel}
        </p>
        <Progress
          value={percent}
          className="mt-2"
          aria-label="Journey progress"
        />
      </div>

      <ol role="list" className="hidden items-center gap-1 sm:flex">
        {stages.map((stage, index) => {
          const isComplete = completedKeys.includes(stage.key)
          const isCurrent = stage.key === currentKey

          return (
            <li
              key={stage.key}
              aria-current={isCurrent ? "step" : undefined}
              className="flex flex-1 items-center gap-1 last:flex-none"
            >
              <div className="flex flex-col items-center gap-1">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium",
                    isComplete && "bg-primary text-primary-foreground",
                    isCurrent &&
                      !isComplete &&
                      "bg-primary/15 text-primary ring-2 ring-primary",
                    !isComplete && !isCurrent && "bg-muted text-muted-foreground"
                  )}
                >
                  {isComplete ? <CheckIcon className="size-3.5" /> : index + 1}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "text-[11px] text-muted-foreground",
                    isCurrent && "font-medium text-foreground"
                  )}
                >
                  {stage.short_label}
                </span>
                <span className="sr-only">
                  {`Step ${index + 1} of ${stages.length}: ${stage.short_label}, ${
                    isComplete
                      ? "completed"
                      : isCurrent
                        ? "in progress"
                        : "upcoming"
                  }`}
                </span>
              </div>
              {index < stages.length - 1 && (
                <div
                  aria-hidden
                  className={cn(
                    "h-px flex-1",
                    isComplete ? "bg-primary" : "bg-border"
                  )}
                />
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
