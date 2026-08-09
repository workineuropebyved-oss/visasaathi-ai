import Link from "next/link"
import { ArrowRightIcon, SparkleIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

const stats = [
  { value: "40+", label: "destination countries" },
  { value: "12k+", label: "eligibility checks run" },
  { value: "4.9/5", label: "average user rating" },
]

export function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-[-10rem] -z-10 flex justify-center blur-3xl"
      >
        <div className="aspect-1155/678 w-[60rem] bg-gradient-to-tr from-indigo-400 via-violet-400 to-sky-300 opacity-25 dark:opacity-20 [clip-path:polygon(74%_44%,100%_61%,97%_26%,85%_0%,80%_2%,72%_32%,60%_62%,32%_15%,0%_38%,10%_100%,50%_74%,60%_60%)]" />
      </div>

      <div className="mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-6 sm:pt-28 sm:pb-24 lg:px-8">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <Badge variant="secondary" className="h-7 rounded-full px-3 text-[13px]">
            <SparkleIcon className="text-muted-foreground" data-icon="inline-start" />
            AI-powered immigration guidance
          </Badge>

          <h1 className="mt-6 text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-6xl sm:leading-[1.1]">
            Your AI co-pilot for{" "}
            <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 bg-clip-text text-transparent">
              moving abroad
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">
            VisaSaathi AI matches you with the right country, checks your visa
            eligibility in minutes, and helps you build a standout
            application — for work, study, business, or permanent residency.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button
              size="lg"
              className="h-11 px-6 text-[15px]"
              render={<Link href="/signup" />}
            >
              Get started for free
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-11 px-6 text-[15px]"
              render={<Link href="#how-it-works" />}
            >
              See how it works
            </Button>
          </div>

          <dl className="mt-16 grid w-full max-w-lg grid-cols-3 gap-4 border-t border-border/60 pt-8">
            {stats.map((stat) => (
              <div key={stat.label} className="flex flex-col items-center">
                <dt className="sr-only">{stat.label}</dt>
                <dd className="text-2xl font-semibold tracking-tight">{stat.value}</dd>
                <dd className="mt-1 text-center text-xs text-muted-foreground">
                  {stat.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
