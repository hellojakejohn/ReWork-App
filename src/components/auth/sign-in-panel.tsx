"use client"

import { signIn } from "next-auth/react"
import { useSearchParams } from "next/navigation"
import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { FREE_FEED_MATCHES, FREE_TAILORS_PER_MONTH } from "@/lib/plans"
import { FIT_HANDOFF_KEY } from "@/lib/fit-handoff"

const ERRORS: Record<string, string> = {
  OAuthSignin: "Google sign-in didn't start. Please try again.",
  OAuthCallback: "Google sign-in didn't finish. Please try again.",
  OAuthCreateAccount: "We couldn't create your account. Please try again.",
  EmailSignin: "We couldn't send that link. Check the address and try again in a minute.",
  Verification: "That sign-in link expired or was already used. Send yourself a new one.",
  OAuthAccountNotLinked: "That email is already linked to a different sign-in method.",
  Callback: "Sign-in didn't finish. Please try again.",
  SessionRequired: "Sign in to see that page.",
}

/** `googleOn` comes from the server (is Google configured?), so the button shows at once. */
export function SignInPanel({ googleOn, emailOn = false }: { googleOn: boolean; emailOn?: boolean }) {
  const searchParams = useSearchParams()
  const error = searchParams.get("error")
  // Deep link to come back to; the server's redirect callback keeps it same-origin.
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard"
  const [starting, setStarting] = useState(false)
  const [email, setEmail] = useState("")
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)
  // They dropped a resume on /start (or /fit) in this tab: say we have it, and warn that an email link
  // opened on another device can't bring it along.
  const [hasResume, setHasResume] = useState(false)
  useEffect(() => {
    try {
      setHasResume(!!window.sessionStorage.getItem(FIT_HANDOFF_KEY))
    } catch {
      // private mode: no handoff to mention
    }
  }, [])
  const [linkError, setLinkError] = useState<string | null>(null)

  async function sendLink(e: FormEvent) {
    e.preventDefault()
    const address = email.trim()
    if (!address || sending) return
    setSending(true)
    setLinkError(null)
    try {
      const res = await signIn("email", { email: address, callbackUrl, redirect: false })
      if (res?.error) setLinkError(ERRORS.EmailSignin)
      else setSentTo(address)
    } catch {
      setLinkError(ERRORS.EmailSignin)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="w-full max-w-md rounded-panel bg-surface p-8 shadow-float sm:p-10">
      <h1 className="font-serif text-4xl font-medium tracking-tight text-text">Sign in</h1>
      <p className="mt-3 leading-relaxed text-text-secondary">
        {hasResume
          ? "Got your resume. Sign in and we'll pick it up, then show the open jobs that fit it."
          : "Upload your resume once. See open jobs that fit you, and get your resume tailored to each one. Nothing made up."}
      </p>

      {error && (
        <p role="alert" className="mt-6 rounded-input bg-removed px-4 py-3 text-sm text-text">
          {ERRORS[error] ?? "Sign-in didn't work. Please try again."}
        </p>
      )}

      {sentTo ? (
        <div role="status" className="mt-8 rounded-input bg-sage px-4 py-5 text-sm leading-relaxed text-text">
          <p className="font-semibold">Check your inbox</p>
          <p className="mt-1 text-text-secondary">
            We sent a sign-in link to <span className="font-medium text-text">{sentTo}</span>. It works once and expires in 15 minutes.{hasResume ? " Open it on this device and in this browser so your resume comes along." : ""} Nothing there? Look in spam, or{" "}
            <button type="button" className="underline underline-offset-2 hover:text-text" onClick={() => setSentTo(null)}>
              use a different email
            </button>
            .
          </p>
        </div>
      ) : (
      <div className="mt-8">
        {googleOn ? (
          <Button
            variant="inverse"
            size="lg"
            className="w-full"
            loading={starting}
            onClick={() => {
              setStarting(true)
              void signIn("google", { callbackUrl })
            }}
          >
            {!starting && (
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            Continue with Google
          </Button>
        ) : (
          !emailOn && <p className="text-sm text-text-muted">Sign-in isn&apos;t available right now. Please try again in a minute.</p>
        )}

        {emailOn && (
          <form onSubmit={sendLink} className={googleOn ? "mt-6 border-t border-border pt-6" : ""}>
            <label htmlFor="signin-email" className="text-sm font-semibold text-text">
              {googleOn ? "Or get a sign-in link by email" : "Get a sign-in link by email"}
            </label>
            <input
              id="signin-email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-2 w-full rounded-input border border-input bg-bg px-4 py-3 text-base text-text placeholder:text-text-muted focus:border-text focus:outline-none"
            />
            {linkError && (
              <p role="alert" className="mt-2 text-sm text-text">
                {linkError}
              </p>
            )}
            <Button type="submit" variant="secondary" size="lg" className="mt-3 w-full" loading={sending}>
              Email me a link
            </Button>
          </form>
        )}
      </div>
      )}

      <p className="mt-4 text-sm leading-relaxed text-text-muted">
        {googleOn ? "Google only shares your name, email and photo. We never read your Gmail or post anything. " : ""}Then: upload your resume, see your matches, tailor one.
      </p>

      <p className="mt-6 text-sm text-text-muted">New here? Signing in creates your account. Your top {FREE_FEED_MATCHES} job matches and {FREE_TAILORS_PER_MONTH} tailors a month are free, no card.</p>

      <p className="mt-8 border-t border-border pt-6 text-xs leading-relaxed text-text-muted">
        By signing in, you agree to the{" "}
        <Link href="/terms" className="underline underline-offset-2 hover:text-text">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-text">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  )
}
