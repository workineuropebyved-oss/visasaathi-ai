import {
  BotMessageSquareIcon,
  FileTextIcon,
  ScanSearchIcon,
  ShieldCheckIcon,
  GlobeIcon,
  MapIcon,
} from "lucide-react"

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"

const features = [
  {
    icon: BotMessageSquareIcon,
    title: "AI Immigration Chat",
    description:
      "Ask anything about visas, timelines, or documentation and get instant, source-grounded answers from your AI advisor.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Visa Eligibility Checker",
    description:
      "Answer a short questionnaire and see which visa pathways you actually qualify for, ranked by your odds of success.",
  },
  {
    icon: GlobeIcon,
    title: "Country Recommendation",
    description:
      "Get a personalized shortlist of destination countries based on your goals, budget, skills, and family situation.",
  },
  {
    icon: FileTextIcon,
    title: "Resume Builder",
    description:
      "Build an ATS-friendly, country-specific resume in minutes with AI suggestions tailored to your target job market.",
  },
  {
    icon: ScanSearchIcon,
    title: "Resume Analyzer",
    description:
      "Upload your existing resume and get an instant score with concrete, actionable improvements before you apply.",
  },
  {
    icon: MapIcon,
    title: "Career Roadmap",
    description:
      "Get a step-by-step plan — from skill gaps to visa filing dates — so you always know your next move.",
  },
]

export function FeaturesSection() {
  return (
    <section id="features" className="scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Everything you need to move, in one place
          </h2>
          <p className="mt-4 text-lg text-muted-foreground text-pretty">
            Six focused tools that replace a dozen browser tabs, forums, and
            expensive consultants.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <Card key={feature.title} className="ring-foreground/10">
              <CardHeader>
                <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <feature.icon className="size-5" />
                </span>
                <CardTitle className="mt-3 text-base">{feature.title}</CardTitle>
                <CardDescription>{feature.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}
