"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const dashboardNav = [
  { label: "Overview", href: "/dashboard" },
  { label: "My Profile", href: "/dashboard/profile" },
  { label: "Eligibility Check", href: "/dashboard/eligibility" },
  { label: "Recommendations", href: "/dashboard/recommendations" },
  { label: "Resumes", href: "/dashboard/resume" },
  { label: "Roadmap", href: "/dashboard/roadmap" },
  { label: "AI Chat", href: "/dashboard/chat" },
] as const

export function DashboardNav() {
  const pathname = usePathname()

  return (
    <nav className="flex items-center gap-1 border-b border-border/60 pb-4">
      {dashboardNav.map((item) => {
        const isActive =
          item.href === "/dashboard"
            ? pathname === item.href
            : pathname.startsWith(item.href)

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              isActive && "bg-muted text-foreground"
            )}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
