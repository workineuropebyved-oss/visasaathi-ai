import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion"

const faqs = [
  {
    question: "Is VisaSaathi AI a substitute for an immigration lawyer?",
    answer:
      "No. We help you understand your options, prepare stronger applications, and stay organized — but for complex cases we recommend pairing our guidance with a licensed immigration attorney. Premium plans include expert review for exactly this reason.",
  },
  {
    question: "How accurate is the eligibility checker?",
    answer:
      "Our models are trained on official immigration criteria and updated as policies change, but eligibility rules can shift quickly. We always show you the source and last-updated date for every recommendation so you can verify independently.",
  },
  {
    question: "Which countries do you currently support?",
    answer:
      "We cover 40+ countries in depth, including Canada, the United States, the United Kingdom, Australia, Germany, the UAE, New Zealand, and Ireland, with more added every month based on user demand.",
  },
  {
    question: "Can I use VisaSaathi AI for study or business visas too?",
    answer:
      "Yes. Alongside work visas and permanent residency, we support student visa pathways and business/investor visas, each with tailored eligibility criteria and document checklists.",
  },
  {
    question: "Is my data kept private?",
    answer:
      "Your profile and documents are encrypted at rest and in transit, and are never sold or shared with third parties. You can export or delete your data at any time from your account settings.",
  },
  {
    question: "Can I cancel my subscription anytime?",
    answer:
      "Yes — Pro and Premium plans are billed monthly with no long-term contract. You can cancel anytime from your dashboard and keep access until the end of your billing period.",
  },
]

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-16 border-t border-border/60 py-20 sm:py-28">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Frequently asked questions
          </h2>
          <p className="mt-4 text-lg text-muted-foreground text-pretty">
            Can&apos;t find what you&apos;re looking for? Ask our AI chat anytime.
          </p>
        </div>

        <Accordion className="mt-10">
          {faqs.map((faq, index) => (
            <AccordionItem key={faq.question} value={`item-${index}`}>
              <AccordionTrigger>{faq.question}</AccordionTrigger>
              <AccordionContent>
                <p>{faq.answer}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  )
}
