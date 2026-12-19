import { describe, expect, it } from 'vitest'
import { FIT_SAMPLE_JOB, FIT_SAMPLE_RESUME } from '@/lib/fit-sample'
import { MIN_JOB_CHARS, MIN_RESUME_CHARS } from '@/lib/public-fit'

describe('fit sample', () => {
  it('is long enough for the check and has no em-dashes', () => {
    expect(FIT_SAMPLE_JOB.trim().length).toBeGreaterThanOrEqual(MIN_JOB_CHARS)
    expect(FIT_SAMPLE_RESUME.trim().length).toBeGreaterThanOrEqual(MIN_RESUME_CHARS)
    expect(FIT_SAMPLE_JOB + FIT_SAMPLE_RESUME).not.toContain('\u2014')
  })
})
