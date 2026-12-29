import type { Metadata } from "next"
import Link from "next/link"
import { LegalPage, Section } from "@/components/site/legal-page"
import { CONTACT_EMAIL } from "@/lib/plans"

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What ReWork collects, who processes it, how long it's kept, and how to download or delete it.",
  alternates: { canonical: "/privacy" },
}

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      summary={
        <ul className="list-disc space-y-1 pl-5">
          <li>ReWork is run by one person, Jakob Johnson, in Saint Paul, Minnesota.</li>
          <li>We store your resume, your job matches, the jobs you tailor for, and what we write for you, so you can come back to it.</li>
          <li>Resume and job text is sent to Anthropic’s paid Claude API to do the rewriting. Anthropic doesn’t use API data to train its models.</li>
          <li>We don’t sell your data, show ads, or share your resume with employers.</li>
          <li>You can download everything or delete your account any time from Settings, Your data.</li>
        </ul>
      }
    >
      <Section title="Who we are">
        <p>
          ReWork (rework.careers) is operated by Jakob Johnson, an individual based in Saint Paul, Minnesota, USA (&quot;we&quot;, &quot;us&quot;). Questions
          about your data go to {mail}.
        </p>
      </Section>

      <Section title="What we collect">
        <ul>
          <li>
            <strong>Your Google account basics.</strong> When you sign in with Google we get your name, email address, profile picture URL and
            Google account ID. We don’t request access to Gmail, Drive, Contacts or anything else in your Google account.
          </li>
          <li>
            <strong>Resumes you upload or paste.</strong> The original file, the text we extract from it, and the structured version (roles,
            bullets, education, skills) that you can edit.
          </li>
          <li>
            <strong>Jobs you tailor for.</strong> The job link you paste, and the job title, company, location and description we read from it or
            that you paste.
          </li>
          <li>
            <strong>Your job match settings and matches.</strong> The job titles you want next, whether you want remote or nearby work, and the
            jobs we matched to each resume, with what you saved or dismissed.
          </li>
          <li>
            <strong>What we generate for you.</strong> Tailored resumes, cover letters, answers to application questions, interview prep, and
            your answers in the evidence interview.
          </li>
          <li>
            <strong>Your application tracker.</strong> Status, notes and follow-up dates you enter.
          </li>
          <li>
            <strong>Billing status.</strong> If you pay, Stripe handles your card. We store your Stripe customer ID, which plan you have and when it
            ends. We never see or store your card number.
          </li>
          <li>
            <strong>Usage events.</strong> Which features you used and when, how long they took, whether they failed, and how many AI tokens they
            used. These never contain your resume or job text.
          </li>
          <li>
            <strong>Free tools.</strong> The free job check and fit check need no account. A pasted job post is sent to Anthropic to list its skills (the post itself is not stored; the list of skills it returns is kept for 30 days under a one-way hash of the post, so the same post always scores the same); your
            pasted or uploaded resume is read on our server, is never sent to an AI, and is not stored. To stop abuse we keep a one-way hash of your IP address and the date with the check&apos;s count (it can&apos;t be turned back into your IP and doesn&apos;t link one day to the next). If you choose to leave your email under a result, we keep that email, which
            tool you used and the site or link that brought you (and when you agreed), and send you that checklist or keyword list. Unsubscribe from any of those
            emails and we stop; we don&apos;t merge that email with an account. On <strong>/start</strong> (upload first), your resume is read on our server only to
            count words and bullets (no AI, nothing stored but the same one-way abuse hash); the file or text itself stays in your browser (up to an hour, so a sign-in link opened in a new tab still finds it) until you sign in, then it is removed from the browser and read into your account.
          </li>
          <li>
            <strong>Page views.</strong> Vercel Web Analytics counts page views without cookies and without identifying you.
          </li>
          <li>
            <strong>Usage analytics.</strong> PostHog records which buttons and pages are used and short screen recordings to find where people get stuck. All text
            and form fields are masked in recordings, so your resume and anything you type are not captured. It sets no cookies, identifies you only by an internal
            id, and is never run on our admin pages.
          </li>
          <li>
            <strong>Server logs.</strong> Our host (Vercel) keeps standard request logs, such as IP address, browser and time, for a short period.
          </li>
          <li>
            <strong>Feedback</strong> you send us through the app or by email.
          </li>
        </ul>
      </Section>

      <Section title="How we use it">
        <ul>
          <li>
            To run the service: read your resume, find open jobs that fit it, tailor it to a job, check the result against your original, write
            cover letters and answers, and keep your history and tracker.
          </li>
          <li>To handle billing and plan limits.</li>
          <li>To find and fix problems, prevent abuse, and understand which parts of the product people use.</li>
          <li>To reply when you contact us.</li>
          <li>
            To email you: a welcome note when you sign up, a one-time nudge if you sign up but don&apos;t finish a first tailored resume, and, on Mondays, the best new
            jobs for your resume (jobs and match numbers only, never your resume text). Turn the weekly email off in Settings, Email, or with the unsubscribe link in any email.
          </li>
        </ul>
        <p>
          We don’t sell your data, we don’t use it for advertising, and we don’t share your resume with employers or recruiters. We don’t use your
          resume to train AI models.
        </p>
      </Section>

      <Section title="Who processes it for us">
        <p>These companies handle data on our behalf, only to provide their service to us:</p>
        <ul>
          <li>
            <strong>Supabase</strong>: our database and file storage, hosted on AWS in the US (Oregon, us-west-2). Your resumes, tailored versions,
            cover letters, tracker and account live here.
          </li>
          <li>
            <strong>PostHog</strong>: usage analytics and masked screen recordings, as described above (US servers).
          </li>
          <li>
            <strong>Vercel</strong>: hosts the website and API, keeps request logs, and provides cookieless page-view analytics.
          </li>
          <li>
            <strong>Anthropic</strong>: when you parse a resume, tailor, write a cover letter or an application answer, build interview prep, run
            the evidence interview or fetch some job pages,
            the relevant text is sent to Anthropic’s Claude API to generate the result. Under its commercial API terms, data sent through the API is
            not used to train its models. Anthropic may keep API data for a limited time to monitor for abuse, under its own policy (see{" "}
            <a href="https://www.anthropic.com/legal/privacy" rel="noopener noreferrer">Anthropic’s privacy policy</a>). We never send your
            resume to free or community AI services.
          </li>
          <li>
            <strong>Stripe</strong>: payments, receipts, subscriptions and the billing portal. Stripe is responsible for your card details.
          </li>
          <li>
            <strong>Google</strong>: sign-in.
          </li>
          <li>
            <strong>Resend</strong>: sends our emails. It gets your email address, your first name and what the email says.
          </li>
        </ul>
        <p>
          When you paste a job link, our server fetches that page (or the job board’s public API) to read the posting. The job site sees a request
          from our server, not from you.
        </p>
        <p>
          <strong>Job matches.</strong> We collect public job postings from employers&apos; own job boards (Greenhouse, Lever, Ashby, SmartRecruiters and Workday)
          into a shared list, and at match time we also search job listings from Adzuna, Himalayas and USAJOBS (only the job-search words from your
          resume, such as titles and your region, are sent to them, never the resume itself). To match you, we compare your resume with those postings on our server, and some posting text is sent to Anthropic
          to pick out the skills each job asks for. Employers don&apos;t see your resume or know you were matched; nothing is sent to them
          until you apply yourself.
        </p>
        <p>
          The Save to ReWork button (a bookmark or our Chrome extension) works the other way round: when you click it on a job page, it reads
          the job title, company, location and description from that page in your own browser and opens ReWork with them. It runs only when you
          click it, reads nothing else from the page, and sends nothing anywhere except to ReWork.
        </p>
        <p>
          When you press Apply in ReWork and then click the extension on the employer&apos;s application form, it gets your application kit
          from ReWork (your contact details, tailored resume, cover letter and saved answers) and types them into the empty fields of that form.
          It never submits the form, never changes what you already typed, and leaves dropdowns, checkboxes and questions about salary,
          sponsorship, work authorization and demographics to you. What you then submit goes to that employer under their own privacy policy.
        </p>
      </Section>

      <Section title="How long we keep it, and deleting it">
        <ul>
          <li>We keep your data while your account exists, so your resumes and history are there when you come back.</li>
          <li>
            Deleting a single resume removes it from your account. Tailored versions you already made from it keep their own copy until you delete
            them or your account.
          </li>
          <li>
            <strong>Deleting your account</strong> (Settings, Your data, Delete my account) cancels any Pro subscription, deletes your uploaded
            files, and deletes your account, resumes, job matches, tailored versions, cover letters, answers, tracker and feedback from our database right away. Database
            backups held by Supabase age out on their normal schedule.
          </li>
          <li>Usage events are kept after account deletion with the link to you removed, so they can’t be tied back to you.</li>
          <li>Stripe keeps records of past payments, as payment processors are required to.</li>
        </ul>
      </Section>

      <Section title="Your choices and rights">
        <ul>
          <li>
            <strong>Download your data</strong>: Settings, Your data, Download my data gives you a JSON file of everything in your account.
          </li>
          <li>
            <strong>Correct it</strong>: edit your resume in the app any time.
          </li>
          <li>
            <strong>Stop emails</strong>: Settings, Email, or the unsubscribe link at the bottom of any email. It takes effect right away.
          </li>
          <li>
            <strong>Delete it</strong>: delete resumes one at a time, or your whole account.
          </li>
          <li>For anything else, including questions under privacy laws where you live, email {mail}. We’ll answer within 30 days.</li>
        </ul>
      </Section>

      <Section title="Cookies and local storage">
        <p>
          We use one essential cookie to keep you signed in, plus the cookies Google and Stripe set during sign-in and checkout. Before you sign
          in, one more first-party cookie remembers which site or link brought you here (like a ?ref= tag or the referring site&apos;s name, never
          the full address) for 30 days, so we can count which posts bring signups. Your browser’s
          local storage remembers small preferences like your resume template and avatar color. We don’t use advertising or cross-site tracking
          cookies.
        </p>
      </Section>

      <Section title="Security">
        <p>
          Traffic is encrypted with HTTPS. Uploaded files are kept in a private storage bucket, and database access is limited to our server. No
          system is perfectly secure; if we learn of a breach that affects your data, we’ll tell you by email.
        </p>
      </Section>

      <Section title="Children">
        <p>ReWork isn’t meant for anyone under 16, and we don’t knowingly collect data from them.</p>
      </Section>

      <Section title="Changes">
        <p>
          If we change this policy, we’ll update the date at the top. If a change affects how we use data you’ve already given us, we’ll email you
          before it takes effect.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Jakob Johnson, Saint Paul, Minnesota, USA. Email {mail}. See also the <Link href="/terms">Terms of Service</Link>.
        </p>
      </Section>
    </LegalPage>
  )
}
