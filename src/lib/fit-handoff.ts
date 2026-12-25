// "Check my fit" -> sign in -> tailor, without pasting everything twice. The free /fit check
// keeps nothing on our servers; when someone taps "Tailor my resume" the job text and resume
// stay in THIS tab's sessionStorage (gone when the tab closes), and the dashboard picks them
// up once after sign-in. Safe for the client.
import { INPUT_LIMITS } from '@/lib/plans'

export const FIT_HANDOFF_KEY = 'rework.fitHandoff'
/** An abandoned sign-in: ignore anything older than this. */
export const FIT_HANDOFF_MAX_AGE_MS = 60 * 60 * 1000
/** Files above this stay out of storage (base64 of 2 MB is ~2.7 MB; the quota is ~5 MB). */
export const FIT_HANDOFF_MAX_FILE_BYTES = 2 * 1024 * 1024

export interface FitHandoff {
  /** Empty when the resume came from /start (upload first, no job yet). */
  job: string
  /** Pasted resume text, when that is how they gave it. */
  resumeText?: string
  /** An uploaded resume, as base64. */
  file?: { name: string; type: string; b64: string }
  savedAt: number
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\u0000/g, '').slice(0, max) : '')

/** Storage is untrusted (any script on the origin could write it): strings only, capped. */
export function cleanHandoff(value: unknown, now = Date.now()): FitHandoff | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (typeof v.savedAt !== 'number' || now - v.savedAt > FIT_HANDOFF_MAX_AGE_MS || v.savedAt > now + 60_000) return null
  const job = str(v.job, INPUT_LIMITS.jobDescriptionChars + 1).trim()
  const out: FitHandoff = { job, savedAt: v.savedAt }
  const resumeText = str(v.resumeText, INPUT_LIMITS.resumeTextChars).trim()
  if (resumeText) out.resumeText = resumeText
  const f = v.file as Record<string, unknown> | undefined
  if (f && typeof f === 'object') {
    const name = str(f.name, 200)
    const type = str(f.type, 120)
    const b64 = str(f.b64, Math.ceil((FIT_HANDOFF_MAX_FILE_BYTES * 4) / 3) + 8)
    if (name && /^[A-Za-z0-9+/=]+$/.test(b64) && b64.length > 0) out.file = { name, type, b64 }
  }
  // A handoff needs a job (from /fit) or a resume (from /start); a bare timestamp is nothing.
  if (!job && !out.resumeText && !out.file) return null
  return out
}

/**
 * `crossTab` (the /start upload) also keeps a copy in localStorage for up to FIT_HANDOFF_MAX_AGE_MS,
 * because the email sign-in link opens in a NEW tab, which has its own sessionStorage. It is
 * removed the moment the dashboard takes it, and swept if it is stale. /fit stays tab-only.
 */
export function stashFitHandoff(h: Omit<FitHandoff, 'savedAt'>, now = Date.now(), opts: { crossTab?: boolean } = {}): void {
  const json = JSON.stringify({ ...h, savedAt: now })
  try {
    window.sessionStorage.setItem(FIT_HANDOFF_KEY, json)
  } catch {
    // private mode or full: the dashboard simply starts empty, as before
  }
  if (!opts.crossTab) return
  try {
    window.localStorage.setItem(FIT_HANDOFF_KEY, json)
  } catch {
    // same: tab-only is still better than nothing
  }
}

function readAndClear(store: Storage): string | null {
  const raw = store.getItem(FIT_HANDOFF_KEY)
  if (raw) store.removeItem(FIT_HANDOFF_KEY)
  return raw
}

/** Reads and clears the handoff (this tab's, else the cross-tab copy): it is used once. */
export function takeFitHandoff(now = Date.now()): FitHandoff | null {
  let found: FitHandoff | null = null
  for (const get of [() => window.sessionStorage, () => window.localStorage]) {
    try {
      const raw = readAndClear(get())
      if (raw && !found) found = cleanHandoff(JSON.parse(raw), now)
    } catch {
      // unreadable: ignore
    }
  }
  return found
}

/** Drops the cross-tab copy if it is stale (called on /start and /fit so nothing lingers). */
export function sweepFitHandoff(now = Date.now()): void {
  try {
    const raw = window.localStorage.getItem(FIT_HANDOFF_KEY)
    if (raw && !cleanHandoff(JSON.parse(raw), now)) window.localStorage.removeItem(FIT_HANDOFF_KEY)
  } catch {
    // nothing to sweep
  }
}

export function clearFitHandoff(): void {
  for (const get of [() => window.sessionStorage, () => window.localStorage]) {
    try {
      get().removeItem(FIT_HANDOFF_KEY)
    } catch {
      // nothing to clear
    }
  }
}

export async function fileToBase64(file: File): Promise<string> {
  const buf = new Uint8Array(await file.arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(bin)
}

export function base64ToFile(h: NonNullable<FitHandoff['file']>): File {
  const bin = atob(h.b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new File([bytes], h.name, { type: h.type || 'application/octet-stream' })
}
