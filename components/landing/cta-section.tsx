import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export function CtaSection() {
  return (
    <section className="py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl bg-primary px-6 py-16 text-center text-primary-foreground sm:px-16">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-indigo-500/20 via-transparent to-sky-500/20"
          />
          <h2 className="relative text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Ready to find your path abroad?
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-pretty text-primary-foreground/80">
            Create your free profile and get your first country match in
            under five minutes.
          </p>
          <div className="relative mt-8 flex justify-center">
            <Button
              size="lg"
              variant="secondary"
              className="h-11 px-6 text-[15px]"
              render={<Link href="/signup" />}
            >
              Get started for free
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
