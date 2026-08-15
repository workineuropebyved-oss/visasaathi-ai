import Link from "next/link"
import { ArrowRightIcon, SparklesIcon } from "lucide-react"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export function JourneyCoachGreeting({
  name,
  message,
}: {
  name: string
  message: string
}) {
  return (
    <Card className="bg-muted/30">
      <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <SparklesIcon className="size-4" />
          </span>
          <p className="text-sm">
            <span className="font-medium">Hi {name} 👋</span> {message}
          </p>
        </div>
        <Button
          variant="outline"
          className="shrink-0"
          render={<Link href="/dashboard/chat" />}
        >
          Ask your coach
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </CardContent>
    </Card>
  )
}
