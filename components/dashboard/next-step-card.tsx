import Link from "next/link"
import { ArrowRightIcon, InfoIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"

export function NextStepCard({
  stageLabel,
  actionLabel,
  actionHref,
  blockedReason,
}: {
  stageLabel: string
  actionLabel: string
  actionHref: string
  blockedReason: string | null
}) {
  return (
    <Card className="ring-primary/20 bg-primary/5">
      <CardHeader>
        <CardTitle className="text-base">Your next step</CardTitle>
        <CardDescription>{stageLabel}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {blockedReason && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <InfoIcon className="mt-0.5 size-4 shrink-0" />
            {blockedReason}
          </p>
        )}
        <Button
          size="lg"
          className="w-full sm:w-auto"
          render={<Link href={actionHref} />}
        >
          {actionLabel}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </CardContent>
    </Card>
  )
}
