import type { Metadata } from "next"
import Link from "next/link"
import { Download } from "lucide-react"
import { InfoPage, Section } from "@/components/site/info-page"
import { Button } from "@/components/ui/button"
import { CONTACT_EMAIL, FREE_COVER_LETTERS_PER_MONTH, FREE_FEED_MATCHES, FREE_TAILORS_PER_MONTH, PASS_PRICE_USD, PRO_MONTHLY_PRICE_USD, SPRINT_PRICE_USD } from "@/lib/plans"
import { OG_DEFAULTS, TWITTER_DEFAULTS } from "@/lib/site"

const TITLE = "For career centers, libraries and job clubs"
const DESCRIPTION =
  "A free resume check your job seekers can use in a minute, with no account. What it does, what is free, what happens to a resume, and a handout and workshop outline you can use."

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/for/career-centers" },
  openGraph: { ...OG_DEFAULTS, title: `${TITLE} | ReWork`, description: DESCRIPTION, url: "/for/career-centers" },
  twitter: { ...TWITTER_DEFAULTS, title: `${TITLE} | ReWork`, description: DESCRIPTION },
}

const FAQS = [
  {
    q: "Does the person need an account?",
    a: "Not for the resume check at rework.careers/fit. They paste a job post, add a resume, and see the result. An account is only for the optional job matching and tailoring.",
  },
  {
    q: "Is it free?",
    a: `The resume check is free for anyone. The account is free too, with a limit each month (${FREE_TAILORS_PER_MONTH} tailored resumes, for example). Paid plans exist and are optional. Nothing on this page needs one.`,
  },
  {
    q: "Will it write things that aren't true?",
    a: "No. The check only compares the resume to the job post. The tailoring tool is built to reuse only what is already in the resume and to ask the person about anything it can't confirm.",
  },
  {
    q: "Who is behind it?",
    a: "One person, Jakob Johnson, in Saint Paul, Minnesota. There is no sales team, so a reply may take a day.",
  },
  {
    q: "Can you count how many people from our group use it?",
    a: `Yes. Ask for a tagged link at ${CONTACT_EMAIL} and sign-ups from it are counted under your group's name. The link works the same for the person. We only keep a short tag, never anyone's full browsing history.`,
  },
]

export default function CareerCentersPage() {
  return (
    <InfoPage
      eyebrow="For career centers"
      title={TITLE}
      intro="A job seeker can find out how well their resume fits a specific job in about a minute, free, with no account. Here is what it does, what it costs and what happens to their resume, so you can decide in a minute whether to pass it on."
      faqs={FAQS}
      note="ReWork is built and run by one person. Nothing here is an endorsement by any organization. Written from how the site works on the date it was last deployed; the privacy policy is the legal version."
    >
      <div className="rounded-card border border-border bg-surface p-5">
        <p className="font-semibold text-text">Share it in one line</p>
        <p className="mt-1 text-sm text-text-secondary">
          &ldquo;Free tool: paste a job post and your resume and see which skills match and which are missing. No account. rework.careers/fit&rdquo;
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/fit">Try the resume check</Link>
          </Button>
          <Button asChild variant="secondary">
            <a href="/handouts/rework-fit-check-handout.pdf" download>
              <Download className="h-4 w-4" /> One-page handout (PDF)
            </a>
          </Button>
        </div>
      </div>

      <Section title="What it does for a job seeker">
        <p>Many people send the same resume to every job. The check shows, for one job at a time, how well the resume lines up with what the post asks for:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>the skills and keywords the job asks for that are already in the resume</li>
          <li>the ones the person already has but words differently</li>
          <li>the ones that are missing</li>
          <li>one overall fit percentage</li>
        </ul>
        <p>
          It is not an ATS score, and it does not promise one. Nobody outside an employer&apos;s own system can. It tells the person what to look at, and it tells them to add a
          skill only if they really have it.
        </p>
      </Section>

      <Section title="The free check, step by step">
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open rework.careers/fit on a phone or computer.</li>
          <li>Paste the text of a job post.</li>
          <li>Upload a resume (PDF or Word) or paste its text.</li>
          <li>Press the button and read the three lists and the score.</li>
        </ol>
        <p>
          There is also a free <Link className="text-text underline underline-offset-4 hover:text-accent-strong" href="/check">job check</Link> that looks at a job post for warning signs.
        </p>
      </Section>

      <Section title="What is free and what is paid">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Free, no account:</strong> the resume check above.</li>
          <li>
            <strong>Free account:</strong> your top {FREE_FEED_MATCHES} job matches, {FREE_TAILORS_PER_MONTH} tailored resumes and {FREE_COVER_LETTERS_PER_MONTH} cover letter a month, an application tracker, and PDF downloads.
          </li>
          <li>
            <strong>Paid, optional:</strong> ${PRO_MONTHLY_PRICE_USD} a month (cancel any time), or a one-time pass with no renewal: ${SPRINT_PRICE_USD} for two weeks or ${PASS_PRICE_USD} for three months. Full list on the{" "}
            <Link className="text-text underline underline-offset-4 hover:text-accent-strong" href="/pricing">pricing page</Link>.
          </li>
        </ul>
        <p>ReWork doesn&apos;t sell your data or share a resume with employers.</p>
      </Section>

      <Section title="What happens to a resume">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>In the free check:</strong> the file or text is read on ReWork&apos;s server to find skills, and it is not saved. An AI model reads the job post only, to list its skills. We only count that a check ran.
          </li>
          <li>
            <strong>If they make an account:</strong> the resume is stored so they can come back to it. A resume sent to an AI model for rewriting goes to Anthropic&apos;s Claude API, which does not train on API data. It is never shared with employers or recruiters, and never sold.
          </li>
          <li><strong>Deleting:</strong> in Settings they can download everything or delete the account, which removes the resumes and files right away.</li>
          <li>
            <strong>Email:</strong> if someone leaves an email under a result, we keep that email and send the checklist they asked for. They can unsubscribe any time.
          </li>
        </ul>
        <p>
          The full version is in the <Link className="text-text underline underline-offset-4 hover:text-accent-strong" href="/privacy">privacy policy</Link>. For clients with strict privacy needs, the free check is the safer starting point, since it keeps nothing.
        </p>
      </Section>

      <Section title="Sharing it with a group">
        <ul className="list-disc space-y-1 pl-5">
          <li>Send or post the link rework.careers/fit. It works on a phone with no install.</li>
          <li>
            Print the <a className="text-text underline underline-offset-4 hover:text-accent-strong" href="/handouts/rework-fit-check-handout.pdf">one-page handout</a>. It has a QR code that opens the check.
          </li>
          <li>Run the 20-minute workshop below, with one projector or screen and everyone on their own phone or laptop.</li>
          <li>Want sign-ups from your group counted? Email {CONTACT_EMAIL} for a tagged link.</li>
        </ul>
      </Section>

      <Section title="A 20-minute workshop you can run">
        <p>Needs: a screen, a job post and a resume per person (their own, or the sample resume the check offers), and the handout. Bring a few real postings people can pick from.</p>
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            <strong>0 to 3 min, the idea.</strong> Ask: &ldquo;When you apply, how do you know the resume matches the job?&rdquo; Most people don&apos;t. Say: a resume that uses the post&apos;s own words is easier for a reader to match to the job, and one resume for every job rarely does that.
          </li>
          <li>
            <strong>3 to 6 min, open the check.</strong> Hand out the sheet. Everyone scans the code or types rework.careers/fit. Say what happens to a resume (see above) so no one is worried.
          </li>
          <li>
            <strong>6 to 12 min, run one together.</strong> Pick one post. Everyone pastes it, adds their resume, and presses the button. Walk the screen through the three lists.
          </li>
          <li>
            <strong>12 to 17 min, fix one thing.</strong> Each person picks one missing or reworded skill and edits their own resume. If they don&apos;t really have it, they leave it out. Pair up and read each other&apos;s change.
          </li>
          <li>
            <strong>17 to 20 min, next steps.</strong> Repeat for each job they apply to. Mention the free account for matching and tailoring, and that it is optional. Take questions.
          </li>
        </ol>
        <p>Keep the same post on screen for everyone in step 3, so you can answer &ldquo;why does mine say missing?&rdquo; with one example.</p>
      </Section>
    </InfoPage>
  )
}
