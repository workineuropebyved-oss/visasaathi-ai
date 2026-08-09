const steps = [
  {
    number: "01",
    title: "Build your profile",
    description:
      "Tell us your education, work experience, budget, and goals — it takes about five minutes.",
  },
  {
    number: "02",
    title: "Get matched instantly",
    description:
      "Our AI ranks countries and visa pathways by your real chances of approval, not generic advice.",
  },
  {
    number: "03",
    title: "Prepare your application",
    description:
      "Generate a tailored resume, analyze it against local job markets, and gather the right documents.",
  },
  {
    number: "04",
    title: "Follow your roadmap",
    description:
      "Track every milestone from application to landing, with reminders so nothing slips through the cracks.",
  },
]

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="scroll-mt-16 border-t border-border/60 bg-muted/30 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            How VisaSaathi AI works
          </h2>
          <p className="mt-4 text-lg text-muted-foreground text-pretty">
            From first question to boarding pass — four steps, guided by AI.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <div key={step.number} className="relative">
              <span className="font-heading text-4xl font-semibold text-primary/15">
                {step.number}
              </span>
              <h3 className="mt-3 text-base font-medium">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
