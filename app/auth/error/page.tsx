import { Suspense } from "react"
import { TriangleAlertIcon } from "lucide-react"

import { AuthShell } from "@/components/auth/auth-shell"
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"

async function ErrorMessage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams

  return (
    <CardDescription>
      {params.error ?? "An unspecified authentication error occurred."}
    </CardDescription>
  )
}

export default function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  return (
    <AuthShell>
      <Card>
        <CardHeader>
          <span className="flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <TriangleAlertIcon className="size-5" />
          </span>
          <CardTitle className="mt-3 text-2xl">Sorry, something went wrong</CardTitle>
          <Suspense>
            <ErrorMessage searchParams={searchParams} />
          </Suspense>
        </CardHeader>
      </Card>
    </AuthShell>
  )
}
