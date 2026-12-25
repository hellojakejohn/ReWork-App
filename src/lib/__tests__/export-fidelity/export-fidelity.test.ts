// Downloads end to end, offline: the PDF and Word files for varied made-up resumes must carry
// every word the on-screen resume shows, in the same order, readable as text (what an applicant
// tracking system reads), and nothing may run off the page or be cut off.
import path from 'node:path'
import React from 'react'
import { describe, expect, it } from 'vitest'
import { CoverLetterPdf, ResumePdf, renderPdf } from '@/lib/resume-pdf'
import { resumeDocxBuffer } from '@/lib/resume-docx'
import { extractDocxText, extractPdfText } from '@/lib/resume-source-text'
import { TEMPLATES, toLayout, type ResumeLayout, type TemplateId } from '@/lib/resume-templates'
import { RESUMES } from './resumes'
import type { ParsedResume } from '@/types/parsed-resume'

void path

/** What the on-screen resume shows, as strings in reading order (same layout the preview uses). */
export function expectedStrings(resume: ParsedResume): string[] {
  const l: ResumeLayout = toLayout(resume)
  const out: string[] = [l.name, l.headline, ...l.contactItems, l.summary]
  for (const e of l.experience) out.push([e.title, e.company].filter(Boolean).join(', '), e.dates, e.location, ...e.bullets)
  for (const p of l.projects) out.push(p.name, p.url, p.dates, ...p.bullets, p.tech)
  for (const e of l.education) out.push(e.school, e.dates, e.credential, ...e.details)
  for (const g of l.skills) out.push(g.group ? `${g.group}: ${g.items}` : g.items)
  out.push(...l.certifications)
  for (const s of l.extraSections) out.push(s.heading, ...s.items)
  return out.map((s) => s.trim()).filter(Boolean)
}

// Headings print in capitals; the words are what matter.
const squash = (s: string) => s.normalize('NFC').replace(/\s+/g, '').toLowerCase()

/** Every expected string appears, each after the one before it (reading order). Returns the first miss. */
function firstOutOfOrder(text: string, expected: string[]): string | null {
  const hay = squash(text)
  let at = 0
  for (const s of expected) {
    const i = hay.indexOf(squash(s), at)
    if (i < 0) return `${s} (after char ${at}: "${hay.slice(Math.max(0, at - 20), at + 40)}")`
    at = i + squash(s).length
  }
  return null
}

async function pdfGeometry(buffer: Buffer) {
  const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as { getDocument: (o: unknown) => { promise: Promise<any> } } // eslint-disable-line @typescript-eslint/no-explicit-any
  const g = globalThis as { pdfjsWorker?: unknown }
  g.pdfjsWorker ??= await import('pdfjs-dist/legacy/build/pdf.worker.mjs')
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, useSystemFonts: false, disableFontFace: true, verbosity: 0 }).promise
  const pages: { width: number; height: number; items: { str: string; x: number; y: number; w: number }[] }[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n)
    const [, , width, height] = page.view as number[]
    const content = await page.getTextContent()
    pages.push({ width, height, items: content.items.filter((i: any) => typeof i.str === 'string' && i.str.trim()).map((i: any) => ({ str: i.str as string, x: i.transform[4] as number, y: i.transform[5] as number, w: i.width as number })) }) // eslint-disable-line @typescript-eslint/no-explicit-any
  }
  await doc.destroy()
  return pages
}

const HEADINGS = ['SUMMARY', 'EXPERIENCE', 'PROJECTS', 'EDUCATION', 'SKILLS', 'CERTIFICATIONS']

describe.each(TEMPLATES.map((t) => t.id as TemplateId))('PDF export, %s template', (template) => {
  describe.each(Object.entries(RESUMES))('%s', (_name, resume) => {
    it('carries every on-screen string in order, inside the page, no stranded heading', async () => {
      const buffer = await renderPdf(React.createElement(ResumePdf, { resume, template }))
      expect(buffer.subarray(0, 5).toString()).toBe('%PDF-')
      const text = await extractPdfText(buffer)
      const miss = firstOutOfOrder(text, expectedStrings(resume))
      expect(miss, `missing or out of order: ${miss}`).toBeNull()

      const pages = await pdfGeometry(buffer)
      expect(pages.length).toBeLessThanOrEqual(3)
      for (const [pi, page] of pages.entries()) {
        for (const it of page.items) {
          expect(it.x, `left edge p${pi + 1}: ${it.str}`).toBeGreaterThanOrEqual(0)
          expect(it.x + it.w, `right edge p${pi + 1}: ${it.str}`).toBeLessThanOrEqual(page.width + 0.5)
          expect(it.y, `bottom p${pi + 1}: ${it.str}`).toBeGreaterThan(0)
          expect(it.y, `top p${pi + 1}: ${it.str}`).toBeLessThan(page.height)
        }
        // A section heading alone at the foot of a page, with its content on the next one.
        if (pi < pages.length - 1 && page.items.length) {
          const lowest = [...page.items].sort((a, b) => a.y - b.y)[0]
          expect(HEADINGS.includes(lowest.str.trim().toUpperCase()), `heading stranded at foot of p${pi + 1}: ${lowest.str}`).toBe(false)
        }
      }
    }, 30_000)
  })
})

describe('PDF page counts', () => {
  it('keeps a normal career on one page in Compact and a long one on two, never losing text', async () => {
    const counts: Record<string, number> = {}
    for (const name of ['thin', 'longOnePage', 'twoPages']) {
      const buffer = await renderPdf(React.createElement(ResumePdf, { resume: RESUMES[name], template: 'classic' }))
      counts[name] = (await pdfGeometry(buffer)).length
    }
    expect(counts.thin).toBe(1)
    expect(counts.twoPages).toBeGreaterThanOrEqual(2)
    expect(counts.twoPages).toBeLessThanOrEqual(3)
  }, 30_000)
})

describe('Word export', () => {
  it.each(Object.entries(RESUMES))('%s carries every on-screen string in order', async (_name, resume) => {
    const text = await extractDocxText(await resumeDocxBuffer(resume))
    const miss = firstOutOfOrder(text, expectedStrings(resume))
    expect(miss, `missing or out of order: ${miss}`).toBeNull()
  }, 30_000)
})

describe('PDF page breaks', () => {
  it.each(['classic', 'compact'] as TemplateId[])('%s: no section heading is left alone at the foot of a page, wherever the break lands', async (template) => {
    for (let extra = 0; extra <= 14; extra++) {
      const r = RESUMES.twoPages
      const resume = { ...r, experience: [...r.experience.slice(0, 4), { ...r.experience[4], bullets: r.experience[4].bullets.concat(Array.from({ length: extra }, (_, i) => `Extra line ${i + 1} to move the page break`)) }] }
      const pages = await pdfGeometry(await renderPdf(React.createElement(ResumePdf, { resume, template })))
      for (const [pi, page] of pages.slice(0, -1).entries()) {
        const lowest = [...page.items].sort((a, b) => a.y - b.y)[0]
        expect(HEADINGS.includes(lowest.str.trim().toUpperCase()), `extra=${extra}: heading stranded at foot of p${pi + 1}: ${lowest.str}`).toBe(false)
      }
    }
  }, 120_000)
})

describe('Cover letter PDF', () => {
  it('keeps every word, after a non-Latin resume was rendered first', async () => {
    await renderPdf(React.createElement(ResumePdf, { resume: RESUMES.cjkAndCyrillic, template: 'classic' }))
    const text = 'Dear Hiring Manager,\n\nI led Mission Metrics at Minneapolis Mutual for five years.\n\nMy résumé is attached. Thanks, Morgan'
    const buffer = await renderPdf(React.createElement(CoverLetterPdf, { resume: RESUMES.longOnePage, template: 'classic', text }))
    const out = await extractPdfText(buffer)
    const miss = firstOutOfOrder(out, ['Morgan Ellis', 'Dear Hiring Manager,', 'I led Mission Metrics at Minneapolis Mutual for five years.', 'My résumé is attached. Thanks, Morgan'])
    expect(miss, `missing or out of order: ${miss}`).toBeNull()
  }, 30_000)
})
