import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanHandoff, FIT_HANDOFF_KEY, FIT_HANDOFF_MAX_AGE_MS, stashFitHandoff, sweepFitHandoff, takeFitHandoff } from '../fit-handoff'

const now = 1_800_000_000_000
describe('fit handoff', () => {
  it('keeps a fresh handoff', () => {
    const h = cleanHandoff({ job: ' Great job post ', resumeText: 'my resume', savedAt: now - 1000 }, now)
    expect(h).toMatchObject({ job: 'Great job post', resumeText: 'my resume' })
  })
  it('drops stale, future-dated and empty ones', () => {
    expect(cleanHandoff({ job: 'x', savedAt: now - FIT_HANDOFF_MAX_AGE_MS - 1 }, now)).toBeNull()
    expect(cleanHandoff({ job: 'x', savedAt: now + 10 * 60_000 }, now)).toBeNull()
    expect(cleanHandoff({ job: '   ', savedAt: now }, now)).toBeNull()
    expect(cleanHandoff({ savedAt: now }, now)).toBeNull()
    expect(cleanHandoff('nope', now)).toBeNull()
  })
  it('only accepts a base64 file', () => {
    expect(cleanHandoff({ job: 'x', savedAt: now, file: { name: 'a.pdf', type: 'application/pdf', b64: 'QUJD' } }, now)?.file?.b64).toBe('QUJD')
    expect(cleanHandoff({ job: 'x', savedAt: now, file: { name: 'a.pdf', type: 'application/pdf', b64: '<script>' } }, now)?.file).toBeUndefined()
  })
  it('ignores non-string fields', () => {
    expect(cleanHandoff({ job: 5, savedAt: now }, now)).toBeNull()
    expect(cleanHandoff({ job: 'x', resumeText: { a: 1 }, savedAt: now }, now)?.resumeText).toBeUndefined()
  })
  it('keeps a resume-only handoff from /start (no job yet)', () => {
    expect(cleanHandoff({ job: '', resumeText: 'my resume text', savedAt: now }, now)).toMatchObject({ job: '', resumeText: 'my resume text' })
    expect(cleanHandoff({ job: '', file: { name: 'a.pdf', type: 'application/pdf', b64: 'QUJD' }, savedAt: now }, now)?.file?.name).toBe('a.pdf')
    expect(cleanHandoff({ job: '', savedAt: now }, now)).toBeNull()
  })

  describe('storage', () => {
    const mk = () => {
      const m = new Map<string, string>()
      return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
    }
    const setup = () => {
      const w = { sessionStorage: mk(), localStorage: mk() }
      vi.stubGlobal('window', w)
      return w
    }
    afterEach(() => vi.unstubAllGlobals())

    it('/start copies to localStorage so a new tab finds it, and taking clears both', () => {
      const w = setup()
      stashFitHandoff({ job: '', resumeText: 'my resume' }, now, { crossTab: true })
      w.sessionStorage.removeItem(FIT_HANDOFF_KEY) // the new tab has no sessionStorage
      expect(takeFitHandoff(now + 1000)?.resumeText).toBe('my resume')
      expect(w.localStorage.getItem(FIT_HANDOFF_KEY)).toBeNull()
      expect(takeFitHandoff(now + 2000)).toBeNull()
    })
    it('/fit stays tab-only', () => {
      const w = setup()
      stashFitHandoff({ job: 'a job post' }, now)
      expect(w.localStorage.getItem(FIT_HANDOFF_KEY)).toBeNull()
    })
    it('sweeps a stale cross-tab copy', () => {
      const w = setup()
      stashFitHandoff({ job: '', resumeText: 'old' }, now, { crossTab: true })
      sweepFitHandoff(now + FIT_HANDOFF_MAX_AGE_MS + 1)
      expect(w.localStorage.getItem(FIT_HANDOFF_KEY)).toBeNull()
    })
  })
})
