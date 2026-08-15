import Link from "next/link"

import type { ActivityItem } from "@/lib/journey"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"

function formatDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" })
}

export function RecentActivityList({ items }: { items: ActivityItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recent activity</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing yet — once you complete a step, it&apos;ll show up here.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <Link
                  href={item.href}
                  className="truncate text-foreground hover:underline"
                >
                  {item.label}
                </Link>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatDate(item.date)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
