import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"

const countries = [
  { flag: "🇨🇦", name: "Canada", pathways: "Express Entry · Study · PNP" },
  { flag: "🇺🇸", name: "United States", pathways: "H-1B · O-1 · EB Green Cards" },
  { flag: "🇬🇧", name: "United Kingdom", pathways: "Skilled Worker · Student" },
  { flag: "🇦🇺", name: "Australia", pathways: "Skilled Independent · Student" },
  { flag: "🇩🇪", name: "Germany", pathways: "Job Seeker · Blue Card" },
  { flag: "🇦🇪", name: "UAE", pathways: "Golden Visa · Employment" },
  { flag: "🇳🇿", name: "New Zealand", pathways: "Skilled Migrant · Study" },
  { flag: "🇮🇪", name: "Ireland", pathways: "Critical Skills · Student" },
]

export function CountriesSection() {
  return (
    <section id="countries" className="scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Destinations we cover
          </h2>
          <p className="mt-4 text-lg text-muted-foreground text-pretty">
            Deep, up-to-date pathway coverage across 40+ countries — here are
            the most popular.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {countries.map((country) => (
            <Card
              key={country.name}
              className="flex-row items-center gap-3 px-4 py-4 ring-foreground/10"
            >
              <span className="text-3xl" aria-hidden>
                {country.flag}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{country.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {country.pathways}
                </p>
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-8 flex justify-center">
          <Badge variant="outline" className="h-7 rounded-full px-3 text-[13px]">
            + 30 more countries inside the app
          </Badge>
        </div>
      </div>
    </section>
  )
}
