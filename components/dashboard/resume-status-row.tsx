import Link from "next/link"
import { ArrowRightIcon, FileTextIcon } from "lucide-react"

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export function ResumeStatusRow({ resumeCount }: { resumeCount: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Resume</CardTitle>
        <CardDescription>
          {resumeCount
            ? `${resumeCount} saved resume${resumeCount === 1 ? "" : "s"}`
            : "Build a resume tailored to your target country"}
        </CardDescription>
      </CardHeader>
      <CardFooter className="justify-end border-t-0 bg-transparent p-0 pt-2">
        <Button
          variant={resumeCount ? "outline" : "default"}
          render={
            <Link
              href={resumeCount ? "/dashboard/resume" : "/dashboard/resume/new"}
            />
          }
        >
          {resumeCount ? "View resumes" : "Build resume"}
          {resumeCount ? (
            <ArrowRightIcon data-icon="inline-end" />
          ) : (
            <FileTextIcon data-icon="inline-end" />
          )}
        </Button>
      </CardFooter>
    </Card>
  )
}
