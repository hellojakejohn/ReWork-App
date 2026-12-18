// Share cards: a link anyone can post (rework.careers/s?...) whose preview image shows a
// fit check or a tailor's result. Only numbers go in the link: never a name, job, company
// or resume text. Pure and client-safe.

export type ShareCard =
  | { kind: 'fit'; score: number; fits: number; otherWords: number; alterations: number }
  | { kind: 'tailor'; before: number; after: number; kept: number }
  /** A free ghost job and scam check: counts of signs, and the employer-board result (0 unknown, 1 still open, 2 gone). */
  | { kind: 'check'; scam: number; ghost: number; fine: number; board: 0 | 1 | 2 }
  /** A tracker milestone: their nth interview or offer, with the running counts. */
  | { kind: 'milestone'; stage: 'interview' | 'offer'; nth: number; applied: number; interviews: number; offers: number }

const int = (v: string | null | undefined, max: number): number | null => {
  if (v == null || !/^\d{1,4}$/.test(v)) return null
  const n = Number(v)
  return n >= 0 && n <= max ? n : null
}

/** Reads a card from query params; null if anything is missing or out of range. */
export function parseShare(params: { get(name: string): string | null }): ShareCard | null {
  const kind = params.get('k')
  if (kind === 'fit') {
    const score = int(params.get('s'), 100)
    const fits = int(params.get('f'), 99)
    const otherWords = int(params.get('o'), 99)
    const alterations = int(params.get('m'), 99)
    if (score === null || fits === null || otherWords === null || alterations === null) return null
    return { kind, score, fits, otherWords, alterations }
  }
  if (kind === 'tailor') {
    const before = int(params.get('b'), 100)
    const after = int(params.get('a'), 100)
    const kept = int(params.get('n'), 999)
    if (before === null || after === null || kept === null) return null
    return { kind, before, after, kept }
  }
  if (kind === 'check') {
    const scam = int(params.get('sc'), 99)
    const ghost = int(params.get('gh'), 99)
    const fine = int(params.get('fn'), 99)
    const board = int(params.get('bd'), 2)
    if (scam === null || ghost === null || fine === null || board === null) return null
    return { kind, scam, ghost, fine, board: board as 0 | 1 | 2 }
  }
  if (kind === 'ms') {
    const st = params.get('st')
    const nth = int(params.get('x'), 999)
    const applied = int(params.get('p'), 9999)
    const interviews = int(params.get('iv'), 999)
    const offers = int(params.get('of'), 99)
    if ((st !== 'i' && st !== 'o') || !nth || applied === null || interviews === null || offers === null) return null
    return { kind: 'milestone', stage: st === 'i' ? 'interview' : 'offer', nth, applied, interviews, offers }
  }
  return null
}

export function shareQuery(card: ShareCard): string {
  const q = new URLSearchParams()
  if (card.kind === 'fit') {
    q.set('k', 'fit')
    q.set('s', String(card.score))
    q.set('f', String(card.fits))
    q.set('o', String(card.otherWords))
    q.set('m', String(card.alterations))
  } else if (card.kind === 'tailor') {
    q.set('k', 'tailor')
    q.set('b', String(card.before))
    q.set('a', String(card.after))
    q.set('n', String(card.kept))
  } else if (card.kind === 'check') {
    q.set('k', 'check')
    q.set('sc', String(card.scam))
    q.set('gh', String(card.ghost))
    q.set('fn', String(card.fine))
    q.set('bd', String(card.board))
  } else {
    q.set('k', 'ms')
    q.set('st', card.stage === 'interview' ? 'i' : 'o')
    q.set('x', String(card.nth))
    q.set('p', String(card.applied))
    q.set('iv', String(card.interviews))
    q.set('of', String(card.offers))
  }
  return q.toString()
}

export type ShareVia = 'x' | 'linkedin' | 'link'

export const X_HANDLE = 'reworkcareers'

/**
 * The link to post. `ref` lets /admin count signups by where the card was shared:
 * share-x, share-linkedin, or share (copied or the phone's share sheet).
 */
export function shareUrl(origin: string, card: ShareCard, via: ShareVia = 'link'): string {
  const ref = via === 'link' ? 'share' : `share-${via}`
  return `${origin.replace(/\/$/, '')}/s?${shareQuery(card)}&ref=${ref}`
}

/** X's compose window with the words and the link filled in. */
export function xIntentUrl(origin: string, card: ShareCard): string {
  // via= adds "via @reworkcareers" to the post, so people can find the account.
  const q = new URLSearchParams({ text: shareText(card), url: shareUrl(origin, card, 'x'), via: X_HANDLE })
  return `https://x.com/intent/post?${q.toString()}`
}

/** LinkedIn's share window (it takes only the link; the card image comes from the link). */
export function linkedInShareUrl(origin: string, card: ShareCard): string {
  return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl(origin, card, 'linkedin'))}`
}

export function shareImagePath(card: ShareCard): string {
  return `/api/og/share?${shareQuery(card)}`
}

/** The words that go with the link when it's posted. */
export function shareText(card: ShareCard): string {
  if (card.kind === 'fit') return `I took my resume's measurements for a job: ${card.score}% skill match. Check yours free, no sign-up.`
  if (card.kind === 'tailor') return `Tailored my resume for a job: ${card.before}% to ${card.after}% fit, and nothing made up.`
  if (card.kind === 'check') {
    return checkHeadline(card) === 'Looks real.'
      ? `Checked a job posting before applying. Free ghost job and scam check, no sign-up.`
      : `Good thing I checked this job posting before applying. Free ghost job and scam check, no sign-up.`
  }
  if (card.stage === 'offer') return `Got an offer! Every resume I sent was tailored to the job, and nothing was made up.`
  return card.nth === 1 ? `Landed my first interview. Tailored resume, nothing made up.` : `Interview number ${card.nth}. Tailored resumes, nothing made up.`
}

/** The line under the headline: plain words, real counts. */
export function shareDetail(card: ShareCard): string {
  if (card.kind === 'fit') {
    const asked = card.fits + card.otherWords + card.alterations
    const shows = card.fits + card.otherWords
    return `The resume already shows ${shows} of the ${asked} skills this job asks for. ${card.alterations} to add or prove.`
  }
  if (card.kind === 'check') {
    const board = card.board === 1 ? ' Still open on the employer\'s own board.' : card.board === 2 ? ' No longer on the employer\'s own board.' : ''
    return `${card.scam} scam ${card.scam === 1 ? 'sign' : 'signs'}, ${card.ghost} ghost-job ${card.ghost === 1 ? 'sign' : 'signs'}, ${card.fine} ${card.fine === 1 ? 'thing' : 'things'} that looked fine.${board}`
  }
  if (card.kind === 'tailor') return `${card.kept} ${card.kept === 1 ? 'line' : 'lines'} rewritten for the job, each checked against the real resume. Nothing made up.`
  return `After ${card.applied} ${card.applied === 1 ? 'application' : 'applications'}, each resume tailored to the job. Nothing made up.`
}

/** Headline for the card and the /s page. */
function checkHeadline(card: { scam: number; ghost: number; board: 0 | 1 | 2 }): string {
  if (card.scam > 0) return 'Scam signs spotted.'
  if (card.ghost > 0 || card.board === 2) return 'Ghost-job signs spotted.'
  return 'Looks real.'
}

export function shareHeadline(card: ShareCard): string {
  if (card.kind === 'check') return checkHeadline(card)
  if (card.kind === 'fit') return `A ${card.score}% skill match, measured.`
  if (card.kind === 'tailor') return `${card.before}% to ${card.after}%, honestly.`
  if (card.stage === 'offer') return card.nth === 1 ? 'An offer.' : `Offer number ${card.nth}.`
  return card.nth === 1 ? 'First interview.' : `Interview number ${card.nth}.`
}
