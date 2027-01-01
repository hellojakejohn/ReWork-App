// Client calls for the one-page flow. Every function resolves to { ok, ... } instead of
// throwing, so cards can show the server's own message.
import { readNdjson } from "@/lib/ndjson"
import type { MasterResumeDTO } from "@/lib/master-dto"
import type { ApplicationDetailDTO, ApplicationSummaryDTO, TrackerCardDTO } from "@/lib/application-dto"
import type { TrackerColumn } from "@/lib/tracker"
import type { ParsedResume } from "@/types/parsed-resume"
import type { BulletChange } from "@/types/tailor"
import type { CoverLetterTone, StoredCoverLetter } from "@/lib/cover-letter-shared"
import type { EvidenceAnswer, EvidenceItem, EvidenceRewrite } from "@/lib/evidence-shared"
import type { FitCoverage, SkillAddition, SkillAnswer } from "@/lib/skill-check-shared"
import type { GapLink, GapPlan } from "@/lib/gap-plan"
import type { JobFacts } from "@/lib/job-checks"
import type { AnswerLength, StoredAnswer } from "@/lib/app-answers-shared"
import type { StoredInterviewPrep } from "@/lib/interview-prep-shared"

export type { MasterResumeDTO, ApplicationDetailDTO, ApplicationSummaryDTO, TrackerCardDTO }

export interface Quota {
  isPro: boolean
  used: number
  limit: number | null // null = unlimited
  remaining: number | null
}

export interface JobDraft {
  url: string
  title: string
  company: string
  location: string
  description: string
  /** A job already on the tracker: tailoring fills that application instead of adding one. */
  applicationId?: string
  /** Posting date, applicants and so on from the link or Save to ReWork (ghost-job signs). Not saved. */
  facts?: JobFacts
  /** Picked from Top matches: the match gets marked tailored once the resume is done. */
  matchId?: string
  /** The match only has a short preview of the ad (Adzuna): ask for the full post first. */
  preview?: boolean
  /** A post carried over from the /fit check: open in paste mode so title and company can be checked. */
  pasted?: boolean
}

export type Failure = { ok: false; error: string; status: number; upgradeRequired?: boolean }

// When the platform answers instead of our route (no JSON body), say what happened.
const PLATFORM_ERRORS: Record<number, string> = {
  413: "That's too large to send. Try a smaller file, or paste the text instead.",
  429: "You're going a bit fast. Wait a minute and try again.",
  504: "That took too long on our side. Please try again.",
}

async function failure(res: Response, fallback: string): Promise<Failure> {
  const data = await res.json().catch(() => ({}))
  return {
    ok: false,
    status: res.status,
    // Our routes say only "Unauthorized" on 401: that's an expired session to the user.
    error: res.status === 401 ? SESSION_EXPIRED : data.error || data.message || PLATFORM_ERRORS[res.status] || fallback,
    upgradeRequired: !!data.upgradeRequired,
  }
}

const SESSION_EXPIRED = "You've been signed out. Sign in again to keep going; nothing you saved is lost."

const CUT_OFF = "That didn't finish on our side. Please try again."

const NETWORK: Failure = { ok: false, status: 0, error: "Can't reach rework. Check your connection and try again." }

export async function loadDashboard(): Promise<
  { ok: true; masters: MasterResumeDTO[]; applications: ApplicationSummaryDTO[]; quota: Quota; coverLetterQuota: Quota } | Failure
> {
  try {
    const res = await fetch("/api/resumes", { cache: "no-store" })
    if (!res.ok) return failure(res, "Couldn't load your resumes.")
    const data = await res.json()
    return { ok: true, masters: data.masters, applications: data.applications, quota: data.quota, coverLetterQuota: data.coverLetterQuota }
  } catch {
    return NETWORK
  }
}

/** Streams real stages to onStage; resolves with the saved master or the server's error. */
async function streamed<T>(res: Response, onStage: (stage: string) => void, fallback: string): Promise<{ ok: true; result: T } | Failure> {
  if (!(res.headers.get("content-type") || "").includes("ndjson")) {
    if (res.ok) return { ok: false, status: 500, error: fallback }
    return failure(res, fallback)
  }
  // No done/error event: the function was killed (maxDuration) or the connection dropped.
  // That's not the user's file or job, so don't say it is.
  let outcome: { ok: true; result: T } | Failure = { ok: false, status: 504, error: CUT_OFF }
  await readNdjson(res, (event) => {
    if (event.type === "stage") onStage(event.stage)
    else if (event.type === "done") outcome = { ok: true, result: event.result as T }
    else outcome = { ok: false, status: event.status, error: event.error }
  })
  return outcome
}

/** `replaces`: id of the master this upload replaces (it gets hidden, not deleted). */
export async function parseResumeInput(input: File | string, onStage: (stage: string) => void, replaces?: string | null) {
  try {
    const res =
      typeof input === "string"
        ? await fetch("/api/resumes/parse", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: input, ...(replaces ? { replaces } : {}) }),
          })
        : await fetch("/api/resumes/parse", {
            method: "POST",
            body: (() => {
              const form = new FormData()
              form.append("file", input)
              if (replaces) form.append("replaces", replaces)
              return form
            })(),
          })
    return await streamed<MasterResumeDTO>(res, onStage, "We couldn't read that file, try again or paste your resume text.")
  } catch {
    return NETWORK
  }
}

export async function saveMaster(id: string, resume: ParsedResume): Promise<{ ok: true; master: MasterResumeDTO } | Failure> {
  try {
    const res = await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resume }),
    })
    if (!res.ok) return failure(res, "Couldn't save your changes.")
    return { ok: true, master: (await res.json()).master }
  } catch {
    return NETWORK
  }
}

export async function renameMaster(id: string, title: string): Promise<{ ok: true; master: MasterResumeDTO } | Failure> {
  try {
    const res = await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    })
    if (!res.ok) return failure(res, "Couldn't rename that resume.")
    return { ok: true, master: (await res.json()).master }
  } catch {
    return NETWORK
  }
}

export async function setMasterHidden(id: string, hidden: boolean): Promise<{ ok: true; master: MasterResumeDTO } | Failure> {
  try {
    const res = await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hidden }),
    })
    if (!res.ok) return failure(res, "Couldn't update that resume.")
    return { ok: true, master: (await res.json()).master }
  } catch {
    return NETWORK
  }
}

export async function deleteMaster(id: string): Promise<{ ok: true } | Failure> {
  try {
    const res = await fetch(`/api/resumes/${id}`, { method: "DELETE" })
    return res.ok ? { ok: true } : failure(res, "Couldn't delete that resume.")
  } catch {
    return NETWORK
  }
}

export async function fetchJobFromUrl(
  url: string
): Promise<{ ok: true; job: JobDraft } | { ok: false; needsPaste: true; reason?: string; message: string } | Failure> {
  try {
    const res = await fetch("/api/job-url/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
    const data = await res.json().catch(() => ({}))
    if (data.needsPaste) return { ok: false, needsPaste: true, reason: data.reason, message: data.message }
    if (!res.ok || !data.success) return { ok: false, status: res.status, error: data.error || "Couldn't read that link." }
    const job = data.job
    return { ok: true, job: { url, title: job.title, company: job.company, location: job.location, description: job.description, facts: job.facts } }
  } catch {
    return NETWORK
  }
}

export async function runTailor(
  resumeId: string,
  job: JobDraft,
  onStage: (stage: string) => void,
  targetKeywords?: string[],
  start?: { score: number; present: string[] }
) {
  try {
    const res = await fetch(`/api/resumes/${resumeId}/tailor`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
      body: JSON.stringify({
        jobTitle: job.title,
        company: job.company,
        location: job.location,
        description: job.description,
        jobUrl: job.url || undefined,
        applicationId: job.applicationId,
        matchId: job.matchId,
        targetKeywords,
        // Where the job started before the skill check, so the receipt counts its gains.
        start: start ? { score: start.score, present: start.present } : undefined,
      }),
    })
    return await streamed<{ application: ApplicationDetailDTO; tailorsRemaining: number | null; referralDays?: number }>(res, onStage, "Tailoring failed. Please try again.")
  } catch {
    return NETWORK
  }
}

export async function loadApplication(id: string): Promise<{ ok: true; application: ApplicationDetailDTO } | Failure> {
  try {
    const res = await fetch(`/api/resumes/applications/${id}`, { cache: "no-store" })
    if (!res.ok) return failure(res, "Couldn't open that tailored resume.")
    void markReviewed(id)
    return { ok: true, application: (await res.json()).application }
  } catch {
    return NETWORK
  }
}

/** The person has seen this result: Home stops pinning its changes. Best effort. */
export async function markReviewed(id: string): Promise<void> {
  try {
    await fetch(`/api/resumes/applications/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reviewed: true }) })
  } catch {
    // Not worth surfacing: the pins just stay a little longer.
  }
}

export async function decideChange(
  applicationId: string,
  changeId: string,
  status: BulletChange["status"]
): Promise<{ ok: true; application: ApplicationDetailDTO } | Failure> {
  try {
    const res = await fetch(`/api/resumes/applications/${applicationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ changeId, status }),
    })
    if (!res.ok) return failure(res, "Couldn't save that.")
    return { ok: true, application: (await res.json()).application }
  } catch {
    return NETWORK
  }
}

export async function writeCoverLetter(
  applicationId: string,
  tone: CoverLetterTone
): Promise<{ ok: true; application: ApplicationDetailDTO; coverLetterQuota: Quota } | Failure> {
  try {
    const res = await fetch(`/api/resumes/applications/${applicationId}/cover-letter`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tone }),
    })
    if (!res.ok) return failure(res, "We couldn't write the letter. Please try again.")
    const data = await res.json()
    return { ok: true, application: data.application, coverLetterQuota: data.coverLetterQuota }
  } catch {
    return NETWORK
  }
}

export async function saveCoverLetter(
  applicationId: string,
  text: string,
  tone: CoverLetterTone
): Promise<{ ok: true; coverLetter: StoredCoverLetter; coverLetterUpdatedAt: string } | Failure> {
  try {
    const res = await fetch(`/api/resumes/applications/${applicationId}/cover-letter`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, tone }),
    })
    if (!res.ok) return failure(res, "Couldn't save the letter.")
    const data = await res.json()
    return { ok: true, coverLetter: data.coverLetter, coverLetterUpdatedAt: data.coverLetterUpdatedAt }
  } catch {
    return NETWORK
  }
}

export interface EvidenceFocus {
  entryId: string
  bullet: string
}

export async function startEvidence(
  resumeId: string,
  focus?: EvidenceFocus | null
): Promise<{ ok: true; items: EvidenceItem[]; answers: EvidenceAnswer[]; message?: string } | Failure> {
  try {
    const res = await fetch(`/api/resumes/${resumeId}/evidence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(focus ? { focus } : {}),
    })
    if (!res.ok) return failure(res, "Couldn't start the interview. Please try again.")
    const data = await res.json()
    return { ok: true, items: data.items ?? [], answers: data.answers ?? [], message: data.message }
  } catch {
    return NETWORK
  }
}

export async function submitEvidence(
  resumeId: string,
  items: EvidenceItem[],
  answers: EvidenceAnswer[]
): Promise<{ ok: true; rewrites: EvidenceRewrite[] } | Failure> {
  try {
    const res = await fetch(`/api/resumes/${resumeId}/evidence/rewrite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items, answers }),
    })
    if (!res.ok) return failure(res, "Couldn't rewrite your bullets. Your answers are saved.")
    return { ok: true, rewrites: (await res.json()).rewrites ?? [] }
  } catch {
    return NETWORK
  }
}

export async function applyEvidence(
  resumeId: string,
  accepted: EvidenceRewrite[]
): Promise<{ ok: true; applied: number; master: MasterResumeDTO } | Failure> {
  try {
    const res = await fetch(`/api/resumes/${resumeId}/evidence/apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accepted }),
    })
    if (!res.ok) return failure(res, "Couldn't save to your resume.")
    const data = await res.json()
    return { ok: true, applied: data.applied, master: data.master }
  } catch {
    return NETWORK
  }
}

async function postJson(url: string, body: unknown): Promise<Response> {
  return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
}

export async function checkFit(resumeId: string, job: JobDraft): Promise<{ ok: true; keywords: string[]; coverage: FitCoverage; base?: number } | Failure> {
  try {
    const res = await postJson(`/api/resumes/${resumeId}/skill-check`, { title: job.title, company: job.company, description: job.description, matchId: job.matchId })
    if (!res.ok) return failure(res, "Couldn't check this job's keywords.")
    const data = await res.json()
    return { ok: true, keywords: data.keywords ?? [], coverage: data.coverage, base: typeof data.base === "number" ? data.base : undefined }
  } catch {
    return NETWORK
  }
}

export type GapPlanDTO = GapPlan & { links: GapLink[] }

/** What it would take to gain each missing skill (cached per skill, free). */
export async function loadGapPlans(resumeId: string, skills: string[]): Promise<{ ok: true; plans: GapPlanDTO[]; partnerLinks: boolean } | Failure> {
  try {
    const res = await postJson(`/api/resumes/${resumeId}/gap-plan`, { skills })
    if (!res.ok) return failure(res, "Couldn't work out a plan. Please try again.")
    const data = await res.json()
    return { ok: true, plans: data.plans ?? [], partnerLinks: !!data.partnerLinks }
  } catch {
    return NETWORK
  }
}

export async function placeSkillAnswers(
  resumeId: string,
  keywords: string[],
  answers: SkillAnswer[]
): Promise<{ ok: true; additions: SkillAddition[] } | Failure> {
  try {
    const res = await postJson(`/api/resumes/${resumeId}/skill-check/place`, { keywords, answers })
    if (!res.ok) return failure(res, "Couldn't place your answers. Please try again.")
    return { ok: true, additions: (await res.json()).additions ?? [] }
  } catch {
    return NETWORK
  }
}

export async function applySkillAnswers(
  resumeId: string,
  keywords: string[],
  answers: SkillAnswer[],
  additions: SkillAddition[]
): Promise<{ ok: true; applied: number; master: MasterResumeDTO; coverage: FitCoverage } | Failure> {
  try {
    const res = await postJson(`/api/resumes/${resumeId}/skill-check/apply`, { keywords, answers, additions })
    if (!res.ok) return failure(res, "Couldn't save to your resume.")
    const data = await res.json()
    return { ok: true, applied: data.applied, master: data.master, coverage: data.coverage }
  } catch {
    return NETWORK
  }
}

export interface TrackerData {
  isPro: boolean
  total: number
  limit: number | null
  applications: TrackerCardDTO[]
}

export async function loadTracker(): Promise<({ ok: true } & TrackerData) | Failure> {
  try {
    const res = await fetch("/api/tracker", { cache: "no-store" })
    if (!res.ok) return failure(res, "Couldn't load your applications.")
    const data = await res.json()
    return { ok: true, isPro: data.isPro, total: data.total, limit: data.limit, applications: data.applications }
  } catch {
    return NETWORK
  }
}

export async function addTrackedJob(job: JobDraft): Promise<{ ok: true; application: TrackerCardDTO } | Failure> {
  try {
    const res = await fetch("/api/tracker", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: job.url, title: job.title, company: job.company, location: job.location, description: job.description }),
    })
    if (!res.ok) return failure(res, "Couldn't add that job.")
    return { ok: true, application: (await res.json()).application }
  } catch {
    return NETWORK
  }
}

export async function updateTracked(
  id: string,
  patch: { column?: TrackerColumn; forwardOnly?: boolean; notes?: string; followUpAt?: string | null }
): Promise<{ ok: true; application: TrackerCardDTO } | Failure> {
  try {
    const res = await fetch(`/api/tracker/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    })
    if (!res.ok) return failure(res, "Couldn't save that.")
    return { ok: true, application: (await res.json()).application }
  } catch {
    return NETWORK
  }
}

export async function deleteTracked(id: string): Promise<{ ok: true } | Failure> {
  try {
    const res = await fetch(`/api/tracker/${id}`, { method: "DELETE" })
    return res.ok ? { ok: true } : failure(res, "Couldn't delete that.")
  } catch {
    return NETWORK
  }
}

// ---------- matches on upload (src/app/api/feed) ----------

export type Workplace = "remote" | "near" | "both"
export interface FeedPrefsDTO {
  targetTitles: string[]
  workplace: Workplace
}
/** The fitting's extra answers, sent with the first search: levels, title words to skip, how it ended. */
export interface FittingAnswers {
  levels?: string[]
  exclude?: string[]
  fitting?: "done" | "skipped"
  /** The job they're after, in their own words. */
  want?: string
}
export interface FeedMatchDTO {
  id: string
  jobId: string
  score: number
  present: string[]
  related: string[]
  missing: string[]
  /** What tailoring can honestly reach (its words plus what it shows in other words). */
  reach: number
  /** The keyword match the Tailor card and Result show: now, and where a tailor takes it. Same scale as the real result. */
  /** Strong / Good / Stretch (older lists may not have it). */
  fit?: "Strong" | "Good" | "Stretch"
  savedAt: string | null
  applicationId: string | null
  isNew: boolean
  /** Visa sponsorship: what the post says, and the employer's H-1B record (null = no data). */
  visa?: { post: "no" | "yes" | null; h1b: { approvals: number; years: string } | null }
  /** Why it's a match: title, skills, level. */
  why?: {
    title: { fit: "close" | "partly" | "different"; wanted: string | null }
    skills: { have: number; other: number; of: number }
    level: { fits: boolean; note: string; near?: boolean }
  }
  /** A remote nursing job's license ask we can't settle from the resume. */
  license?: string
  job: { title: string; company: string; location: string; remote: boolean; payLabel: string | null; postedAt: string | null; url: string; via: string | null }
}
export interface FeedDTO {
  prefs: FeedPrefsDTO | null
  suggestedTitles: string[]
  matchedAt: string | null
  matches: FeedMatchDTO[]
  total: number
  /** Free accounts: the next few matches Pro would show (title and employer only). */
  locked?: { title: string; company: string }[]
  limit: number
  isPro: boolean
  /** Saved filter: jobs with these words in the title are left out. */
  filters?: { exclude: string[] }
  /** The saved fitting: levels, how it ended (null = never done), and the levels we'd pre-fill. */
  fitting?: { levels: string[]; status: "done" | "skipped" | null; suggestedLevels: string[]; want?: string }
  /** The one-time gift tailor of the top Strong match (pending while it runs). */
  autoTailor?: { state: "pending" | "done"; matchId: string; applicationId: string | null } | null
  /** The feed tables aren't there yet: hide the feed. */
  unavailable?: boolean
}

type FeedResult = ({ ok: true } & FeedDTO) | Failure
const feedInflight = new Map<string, Promise<FeedResult>>()

/** Concurrent callers for one resume (Home and the matches panel mount together) share one request. */
export function loadFeed(resumeId: string): Promise<FeedResult> {
  const hit = feedInflight.get(resumeId)
  if (hit) return hit
  const p = loadFeedOnce(resumeId).finally(() => feedInflight.delete(resumeId))
  feedInflight.set(resumeId, p)
  return p
}

async function loadFeedOnce(resumeId: string): Promise<FeedResult> {
  try {
    const res = await fetch(`/api/feed?resumeId=${encodeURIComponent(resumeId)}`)
    if (!res.ok) return failure(res, "Couldn't load your job matches.")
    return { ok: true, ...(await res.json()) }
  } catch {
    return NETWORK
  }
}

/** Saves the answer and looks for jobs (takes a while the first time: up to a minute). */
export async function findMatches(resumeId: string, prefs: FeedPrefsDTO, fitting: FittingAnswers = {}): Promise<({ ok: true } & FeedDTO) | (Failure & Partial<FeedDTO>)> {
  try {
    const res = await postJson("/api/feed", { resumeId, ...prefs, ...fitting })
    if (!res.ok) {
      const data = await res.clone().json().catch(() => ({}))
      return { ...(data.matches ? data : {}), ...(await failure(res, "Couldn't look for jobs just now.")) }
    }
    return { ok: true, ...(await res.json()) }
  } catch {
    return NETWORK
  }
}

/** The full job behind a match, ready for the Tailor card. */
export async function openMatch(id: string): Promise<{ ok: true; job: JobDraft & { closed: boolean } } | Failure> {
  try {
    const res = await fetch(`/api/feed/matches/${id}`)
    if (!res.ok) return failure(res, "Couldn't open this job.")
    const { job } = await res.json()
    return { ok: true, job: { url: job.url ?? "", title: job.title, company: job.company, location: job.location ?? "", description: job.description ?? "", matchId: id, closed: !!job.closed, preview: !!job.preview } }
  } catch {
    return NETWORK
  }
}

export async function markMatch(id: string, action: "save" | "unsave" | "dismiss" | "seen" | "tailored" | "auto_tailor_shown" | "auto_tailor_opened", applicationId?: string): Promise<{ ok: true; tracked?: boolean } | Failure> {
  try {
    const res = await fetch(`/api/feed/matches/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, applicationId }) })
    if (!res.ok) return failure(res, "Couldn't update this match.")
    const data = await res.json().catch(() => null)
    return { ok: true, tracked: data?.tracked }
  } catch {
    return NETWORK
  }
}

/** Apply pressed: the extension will fill this job's form (src/app/api/apply). */
export async function startApply(applicationId: string): Promise<{ ok: true } | Failure> {
  try {
    const res = await postJson("/api/apply/start", { applicationId })
    if (!res.ok) return failure(res, "Couldn't get your application kit ready.")
    return { ok: true }
  } catch {
    return NETWORK
  }
}

// ---------- application answers ----------

const answersUrl = (applicationId: string) => `/api/resumes/applications/${applicationId}/answers`

export async function loadAnswersQuota(applicationId: string): Promise<{ ok: true; answersQuota: Quota } | Failure> {
  try {
    const res = await fetch(answersUrl(applicationId), { cache: "no-store" })
    if (!res.ok) return failure(res, "Couldn't load your answers.")
    return { ok: true, answersQuota: (await res.json()).answersQuota }
  } catch {
    return NETWORK
  }
}

export async function writeAnswer(
  applicationId: string,
  question: string,
  length: AnswerLength
): Promise<{ ok: true; answers: StoredAnswer[]; answersQuota: Quota } | Failure> {
  try {
    const res = await fetch(answersUrl(applicationId), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, length }),
    })
    if (!res.ok) return failure(res, "We couldn't write that answer. Please try again.")
    const data = await res.json()
    return { ok: true, answers: data.answers, answersQuota: data.answersQuota }
  } catch {
    return NETWORK
  }
}

export async function saveAnswer(applicationId: string, answerId: string, text: string): Promise<{ ok: true; answers: StoredAnswer[] } | Failure> {
  try {
    const res = await fetch(answersUrl(applicationId), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answerId, text }),
    })
    if (!res.ok) return failure(res, "Couldn't save that answer.")
    return { ok: true, answers: (await res.json()).answers }
  } catch {
    return NETWORK
  }
}

export async function deleteAnswer(applicationId: string, answerId: string): Promise<{ ok: true; answers: StoredAnswer[] } | Failure> {
  try {
    const res = await fetch(answersUrl(applicationId), {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answerId }),
    })
    if (!res.ok) return failure(res, "Couldn't delete that answer.")
    return { ok: true, answers: (await res.json()).answers }
  } catch {
    return NETWORK
  }
}

// ---------- interview prep ----------

const prepUrl = (applicationId: string) => `/api/resumes/applications/${applicationId}/interview-prep`

export async function loadPrepQuota(applicationId: string): Promise<{ ok: true; prepQuota: Quota } | Failure> {
  try {
    const res = await fetch(prepUrl(applicationId), { cache: "no-store" })
    if (!res.ok) return failure(res, "Couldn't load your interview prep.")
    return { ok: true, prepQuota: (await res.json()).prepQuota }
  } catch {
    return NETWORK
  }
}

export async function buildInterviewPrep(applicationId: string): Promise<{ ok: true; interviewPrep: StoredInterviewPrep; prepQuota: Quota } | Failure> {
  try {
    const res = await fetch(prepUrl(applicationId), { method: "POST" })
    if (!res.ok) return failure(res, "We couldn't build your interview prep. Please try again.")
    const data = await res.json()
    return { ok: true, interviewPrep: data.interviewPrep, prepQuota: data.prepQuota }
  } catch {
    return NETWORK
  }
}

/** Saves the "leave out jobs with these title words" filter. */
export async function saveExcludeWords(exclude: string[]): Promise<{ ok: true; exclude: string[] } | Failure> {
  try {
    const res = await fetch("/api/feed/filters", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ exclude }) })
    if (!res.ok) return failure(res, "Couldn't save that filter.")
    return { ok: true, exclude: (await res.json()).exclude }
  } catch {
    return NETWORK
  }
}

/** Writes the kept bullet changes of one result into the master resume (all kept, or just `changeIds`). */
export async function saveChangesToMaster(applicationId: string, changeIds?: string[]): Promise<{ ok: true; applied: number; skipped: number; master: MasterResumeDTO } | Failure> {
  try {
    const res = await fetch(`/api/resumes/applications/${applicationId}/to-master`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ changeIds }) })
    if (!res.ok) return failure(res, "Couldn't save that to your resume.")
    const data = await res.json()
    return { ok: true, applied: data.applied, skipped: Number(data.skipped) || 0, master: data.master }
  } catch {
    return NETWORK
  }
}

/** Logs a fitting step (server event; the browser's PostHog gets the same one from the component). */
export function logFitting(body: { event: "started" | "step"; step?: string; n?: number; existing?: boolean } | { dismiss: true }): void {
  void fetch("/api/feed/fitting", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => {})
}
