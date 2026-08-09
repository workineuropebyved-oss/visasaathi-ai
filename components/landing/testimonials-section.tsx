import { StarIcon } from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Card, CardContent } from "@/components/ui/card"

const testimonials = [
  {
    quote:
      "I went from browsing forums for months to having a clear visa strategy in an afternoon. The eligibility checker alone saved me a $2,000 consultant fee.",
    name: "Ananya R.",
    role: "Software Engineer → Canada",
    initials: "AR",
  },
  {
    quote:
      "The resume analyzer flagged formatting issues I never knew were hurting my ATS score in the UK. Landed three interviews in my first week after fixing them.",
    name: "Daniel K.",
    role: "Data Analyst → United Kingdom",
    initials: "DK",
  },
  {
    quote:
      "The career roadmap kept our whole family on track — visa filing dates, document deadlines, everything in one timeline instead of a dozen spreadsheets.",
    name: "Priya & Arjun M.",
    role: "Relocating → Australia",
    initials: "PM",
  },
]

export function TestimonialsSection() {
  return (
    <section id="testimonials" className="scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Loved by people building a life abroad
          </h2>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
          {testimonials.map((testimonial) => (
            <Card key={testimonial.name} className="ring-foreground/10">
              <CardContent className="flex h-full flex-col">
                <div className="flex gap-0.5 text-amber-500">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <StarIcon key={i} className="size-3.5 fill-current" />
                  ))}
                </div>
                <p className="mt-4 flex-1 text-sm text-pretty text-foreground">
                  &ldquo;{testimonial.quote}&rdquo;
                </p>
                <div className="mt-6 flex items-center gap-3">
                  <Avatar size="sm">
                    <AvatarFallback>{testimonial.initials}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">{testimonial.name}</p>
                    <p className="text-xs text-muted-foreground">{testimonial.role}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
