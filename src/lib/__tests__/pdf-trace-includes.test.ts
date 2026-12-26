// Every API route that reads an uploaded PDF must be in next.config.ts outputFileTracingIncludes,
// or pdfjs loses its worker on Vercel and every PDF upload fails (it happened to /api/resume-peek).
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(__dirname, '..', '..', '..')
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })

describe('pdfjs trace includes', () => {
  it('lists every route that extracts PDF text', () => {
    const config = readFileSync(join(root, 'next.config.ts'), 'utf8')
    const apiDir = join(root, 'src', 'app', 'api')
    const routes = walk(apiDir).filter((p) => p.endsWith('route.ts'))
    const missing = routes
      .filter((p) => /extractPdfText|parseResume|health-files/.test(readFileSync(p, 'utf8')))
      .map((p) => '/api/' + p.slice(apiDir.length + 1).replace(/\/route\.ts$/, ''))
      .filter((r) => !config.includes(`'${r}'`))
    expect(missing).toEqual([])
  })
})
