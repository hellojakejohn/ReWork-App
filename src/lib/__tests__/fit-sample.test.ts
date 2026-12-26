import { describe, expect, it } from 'vitest'
import { FIT_SAMPLE_JOB, FIT_SAMPLE_RESUME, realFitInput } from '@/lib/fit-sample'

describe('realFitInput (what a /fit check carries into a new account)', () => {
  it('drops the sample resume and sample job', () => {
    expect(realFitInput(FIT_SAMPLE_JOB, FIT_SAMPLE_RESUME)).toEqual({ job: '', resumeText: '' })
    expect(realFitInput(`  ${FIT_SAMPLE_JOB}\n`, `${FIT_SAMPLE_RESUME}  `)).toEqual({ job: '', resumeText: '' })
  })
  it('keeps a real job pasted next to the sample resume, and the other way round', () => {
    expect(realFitInput('Nurse, St Paul. Real post text.', FIT_SAMPLE_RESUME)).toEqual({ job: 'Nurse, St Paul. Real post text.', resumeText: '' })
    expect(realFitInput(FIT_SAMPLE_JOB, 'Jane Doe\nRN')).toEqual({ job: '', resumeText: 'Jane Doe\nRN' })
  })
  it('keeps an edited sample (it is theirs now)', () => {
    const edited = FIT_SAMPLE_RESUME.replace('Marcus Webb', 'Jane Doe')
    expect(realFitInput('x', edited).resumeText).toBe(edited)
  })
})
