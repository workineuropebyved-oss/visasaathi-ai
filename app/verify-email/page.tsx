import type { Metadata } from "next"
import { MailCheckIcon } from "lucide-react"

import { AuthShell } from "@/components/auth/auth-shell"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card"

export const metadata: Metadata = {
  title: "Verify your email",
}

export default function VerifyEmailPage() {
  return (
    <AuthShell>
      <Card>
        <CardHeader>
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <MailCheckIcon className="size-5" />
          </span>
          <CardTitle className="mt-3 text-2xl">Check your inbox</CardTitle>
          <CardDescription>Confirm your email to finish signing up</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            We&apos;ve sent a confirmation link to your email address. Click
            it to activate your account, then log in to reach your
            dashboard.
          </p>
        </CardContent>
      </Card>
    </AuthShell>
  )
}
