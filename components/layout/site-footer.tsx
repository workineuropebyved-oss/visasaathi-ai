import Link from "next/link"
import { CompassIcon } from "lucide-react"

import { siteConfig } from "@/lib/constants"

const footerLinks = {
  Product: [
    { label: "AI Chat", href: "/chat" },
    { label: "Resume Builder", href: "/resume-builder" },
    { label: "Resume Analyzer", href: "/resume-analyzer" },
    { label: "Eligibility Checker", href: "/eligibility" },
    { label: "Country Finder", href: "/countries" },
    { label: "Career Roadmap", href: "/roadmap" },
  ],
  Company: [
    { label: "About", href: "/#" },
    { label: "Pricing", href: "/#pricing" },
    { label: "FAQ", href: "/#faq" },
    { label: "Contact", href: "/#" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "/#" },
    { label: "Terms of Service", href: "/#" },
  ],
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border/60">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          <div className="col-span-2">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <CompassIcon className="size-4.5" />
              </span>
              <span className="text-[15px]">{siteConfig.name}</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">
              {siteConfig.description}
            </p>
          </div>

          {Object.entries(footerLinks).map(([heading, links]) => (
            <div key={heading}>
              <h3 className="text-sm font-medium">{heading}</h3>
              <ul className="mt-3 space-y-2.5">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-6 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            &copy; {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">
            Built for people chasing a life abroad.
          </p>
        </div>
      </div>
    </footer>
  )
}
