// Himalayas' terms: credit them visibly on every job, linked to himalayas.app
// (https://himalayas.app/terms#api). Client-safe, shared by match cards and the weekly email.
export const HIMALAYAS_HOME = 'https://himalayas.app'
export const HIMALAYAS_LABEL = 'via Himalayas'

// Jobicy's fair-use terms: keep Jobicy as the source (https://github.com/Jobicy/remote-jobs-api).
export const JOBICY_HOME = 'https://jobicy.com'
export const JOBICY_LABEL = 'via Jobicy'

/** The plain "via X" credit for a job's source (Adzuna has its own badge), else null. */
export function creditOf(via: string | null | undefined): { home: string; label: string } | null {
  if (via === 'Himalayas') return { home: HIMALAYAS_HOME, label: HIMALAYAS_LABEL }
  if (via === 'Jobicy') return { home: JOBICY_HOME, label: JOBICY_LABEL }
  return null
}
