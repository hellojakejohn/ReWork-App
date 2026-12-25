// PDF for a master or tailored resume, Classic or Modern, and the matching cover letter.
// Embedded Tinos/Arimo (metric twins of Times/Helvetica with Latin Extended, Vietnamese,
// Greek and Cyrillic), single column, real selectable text: what ATS parsers read best.
// The built-in PDF fonts garbled names like Trần or Dvořák.
import path from 'path'
import React from 'react'
import { Document, Font, Link, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer'
import { TEMPLATE_STYLE, toLayout, type TemplateId } from '@/lib/resume-templates'
import { letterBlocks } from '@/lib/resume-docx'
import type { ParsedResume } from '@/types/parsed-resume'

// Files live in src/lib/fonts (traced into the download functions by next.config.ts).
const FONT_DIR = path.join(process.cwd(), 'src/lib/fonts')
function registerFonts() {
  for (const [family, file] of [
  ['Tinos', 'Tinos_400Regular.ttf'],
  ['Tinos-Bold', 'Tinos_700Bold.ttf'],
  ['Tinos-Italic', 'Tinos_400Regular_Italic.ttf'],
  ['Arimo', 'Arimo_400Regular.ttf'],
  ['Arimo-Bold', 'Arimo_700Bold.ttf'],
  ['Arimo-Italic', 'Arimo_400Regular_Italic.ttf'],
  ]) {
    Font.register({ family, src: path.join(FONT_DIR, file) })
  }
}
registerFonts()
// Never split words with hyphens: "migra-/tion" breaks ATS keyword matching.
Font.registerHyphenationCallback((word) => [word])

/**
 * Render a ResumePdf / CoverLetterPdf element to a PDF buffer. react-pdf keeps one loaded copy of
 * each font for the life of the server, and the glyph-to-text map inside it is shared between
 * renders: after a resume with Cyrillic (or other non-Latin) text, later PDFs came out with
 * letters like "M" missing from the selectable text, which is what an ATS reads. Registering
 * fresh font objects before each render gives every file its own clean copy.
 */
export async function renderPdf(element: React.ReactElement): Promise<Buffer> {
  Font.clear()
  // clear() also drops react-pdf's built-in default family, which the renderer looks up.
  Font.register({
    family: 'Helvetica',
    fonts: [
      { src: 'Helvetica', fontStyle: 'normal', fontWeight: 400 },
      { src: 'Helvetica-Bold', fontStyle: 'normal', fontWeight: 700 },
      { src: 'Helvetica-Oblique', fontStyle: 'italic', fontWeight: 400 },
      { src: 'Helvetica-BoldOblique', fontStyle: 'italic', fontWeight: 700 },
    ],
  })
  registerFonts()
  return Buffer.from(await renderToBuffer(element as never))
}

function styles(template: TemplateId) {
  const t = TEMPLATE_STYLE[template]
  const font = t.serif ? 'Tinos' : 'Arimo'
  const bold = t.serif ? 'Tinos-Bold' : 'Arimo-Bold'
  const italic = t.serif ? 'Tinos-Italic' : 'Arimo-Italic'
  // Compact: smaller type and gaps so a long career fits on one page.
  const c = t.compact
  return StyleSheet.create({
    page: { paddingVertical: c ? 30 : 40, paddingHorizontal: c ? 38 : 46, fontFamily: font, fontSize: c ? 9.3 : 10, lineHeight: c ? 1.25 : 1.35, color: '#111827' },
    header: { marginBottom: 10, alignItems: t.centered ? 'center' : 'flex-start' },
    // An explicit lineHeight: the page's inherited one is sized for 10pt text, so a 20pt
    // name overflowed its line and the headline drew over it.
    name: { fontFamily: bold, fontSize: t.serif ? 20 : 19, lineHeight: 1.2, letterSpacing: t.serif ? 1 : 0, color: t.serif ? '#111827' : '#0F172A' },
    headline: { fontSize: 11, marginTop: 2, color: t.serif ? '#374151' : t.accent },
    contact: { fontSize: 9, color: '#374151' },
    contactRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: t.centered ? 'center' : 'flex-start', marginTop: 4 },
    section: { marginTop: c ? 6 : 9 },
    heading: {
      fontFamily: bold,
      fontSize: c ? 9.8 : 10.5,
      color: t.accent,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      borderBottomWidth: t.serif ? 0.8 : 0.6,
      borderBottomColor: t.rule,
      paddingBottom: 2,
      marginBottom: c ? 3 : 5,
    },
    row: { flexDirection: 'row', justifyContent: 'space-between' },
    entry: { marginBottom: c ? 4 : 6 },
    strong: { fontFamily: bold },
    muted: { color: '#4B5563' },
    italic: { fontFamily: italic, color: '#374151' },
    bullet: { flexDirection: 'row', marginTop: c ? 0.8 : 1.5 },
    bulletDot: { width: 10 },
    bulletText: { flex: 1 },
    small: { fontSize: 9 },
  })
}

// `lead` (optional) is kept on the same page as the first bullet, so a section title or an
// entry's title row is never left alone at the foot of a page.
function Bullets({ items, s, lead }: { items: string[]; s: ReturnType<typeof styles>; lead?: React.ReactNode }) {
  const bullet = (text: string, i: number) => (
    <View key={i} style={s.bullet} wrap={false}>
      <Text style={s.bulletDot}>•</Text>
      <Text style={s.bulletText}>{text}</Text>
    </View>
  )
  if (!lead) return <>{items.map(bullet)}</>
  return (
    <>
      <View wrap={false}>
        {lead}
        {items.slice(0, 1).map(bullet)}
      </View>
      {items.slice(1).map((text, i) => bullet(text, i + 1))}
    </>
  )
}

function Header({ l, s }: { l: ReturnType<typeof toLayout>; s: ReturnType<typeof styles> }) {
  return (
    <View style={s.header}>
      {l.name ? <Text style={s.name}>{l.name}</Text> : null}
      {l.headline ? <Text style={s.headline}>{l.headline}</Text> : null}
      {/* Each item wraps as a unit: one long Text broke lines mid-run and drew a stray "-". */}
      {l.contactItems.length ? (
        <View style={s.contactRow}>
          {l.contactItems.map((item, i) => (
            <Text key={i} style={s.contact}>
              {i < l.contactItems.length - 1 ? `${item}  |  ` : item}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  )
}

/** Cover letter with the resume's header. `text`: blocks separated by blank lines. */
export function CoverLetterPdf({ resume, template, text, date = new Date() }: { resume: ParsedResume; template: TemplateId; text: string; date?: Date }) {
  const s = styles(template)
  const l = toLayout(resume)
  const blocks = letterBlocks(text)
  return (
    <Document title={l.name ? `${l.name} Cover Letter` : 'Cover Letter'} author={l.name || undefined}>
      <Page size="LETTER" style={[s.page, { fontSize: 10.5, lineHeight: 1.45 }]}>
        <Header l={l} s={s} />
        <Text style={{ marginTop: 18, marginBottom: 14 }}>{date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</Text>
        {blocks.map((block, i) => (
          <Text key={i} style={{ marginBottom: 10 }}>
            {block}
          </Text>
        ))}
      </Page>
    </Document>
  )
}

// The free plan's PDFs carry one small line at the foot of each page. Pro removes it.
export const SEAM_LINE = 'Tailored with ReWork · rework.careers'

export function ResumePdf({ resume, template, seam = false }: { resume: ParsedResume; template: TemplateId; seam?: boolean }) {
  const s = styles(template)
  const l = toLayout(resume)
  return (
    <Document title={l.name ? `${l.name} Resume` : 'Resume'} author={l.name || undefined}>
      <Page size="LETTER" style={s.page}>
        <Header l={l} s={s} />

        {l.summary ? (
          <View style={s.section}>
            <View wrap={false}>
              <Text style={s.heading}>Summary</Text>
              <Text>{l.summary}</Text>
            </View>
          </View>
        ) : null}

        {l.experience.length ? (
          <View style={s.section}>
            {l.experience.map((e, i) => (
              <View key={e.key} style={s.entry}>
                <Bullets
                  items={e.bullets}
                  s={s}
                  lead={
                    <>
                      {i === 0 ? <Text style={s.heading}>Experience</Text> : null}
                      <View style={s.row} wrap={false}>
                        <Text style={s.strong}>{[e.title, e.company].filter(Boolean).join(', ')}</Text>
                        <Text style={s.muted}>{e.dates}</Text>
                      </View>
                      {e.location ? <Text style={[s.italic, s.small]}>{e.location}</Text> : null}
                    </>
                  }
                />
              </View>
            ))}
          </View>
        ) : null}

        {l.projects.length ? (
          <View style={s.section}>
            {l.projects.map((p, i) => (
              <View key={p.key} style={s.entry}>
                <Bullets
                  items={p.bullets}
                  s={s}
                  lead={
                    <>
                      {i === 0 ? <Text style={s.heading}>Projects</Text> : null}
                      <View style={s.row} wrap={false}>
                        <Text>
                          <Text style={s.strong}>{p.name}</Text>
                          {p.url ? '  ' : null}
                          {p.url ? <Link src={p.url.includes('://') ? p.url : `https://${p.url}`}>{p.url}</Link> : null}
                        </Text>
                        <Text style={s.muted}>{p.dates}</Text>
                      </View>
                    </>
                  }
                />
                {p.tech ? <Text style={[s.italic, s.small]}>{p.tech}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}

        {l.education.length ? (
          <View style={s.section}>
            {l.education.map((e, i) => (
              <View key={e.key} style={s.entry} wrap={false}>
                {i === 0 ? <Text style={s.heading}>Education</Text> : null}
                <View style={s.row}>
                  <Text style={s.strong}>{e.school}</Text>
                  <Text style={s.muted}>{e.dates}</Text>
                </View>
                {e.credential ? <Text>{e.credential}</Text> : null}
                <Bullets items={e.details} s={s} />
              </View>
            ))}
          </View>
        ) : null}

        {l.skills.length ? (
          <View style={s.section}>
            {l.skills.map((g, i) => (
              <View key={i} wrap={false}>
                {i === 0 ? <Text style={s.heading}>Skills</Text> : null}
                <Text style={{ marginBottom: 1.5 }}>
                  {g.group ? <Text style={s.strong}>{`${g.group}: `}</Text> : null}
                  {g.items}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {l.certifications.length ? (
          <View style={s.section}>
            <Bullets items={l.certifications} s={s} lead={<Text style={s.heading}>Certifications</Text>} />
          </View>
        ) : null}

        {l.extraSections.map((section, i) => (
          <View key={i} style={s.section}>
            <Bullets items={section.items} s={s} lead={<Text style={s.heading}>{section.heading}</Text>} />
          </View>
        ))}
        {seam && (
          <Text fixed style={{ position: 'absolute', bottom: 14, left: 0, right: 0, textAlign: 'center', fontSize: 7, color: '#9CA3AF', fontFamily: 'Arimo' }}>
            {SEAM_LINE}
          </Text>
        )}
      </Page>
    </Document>
  )
}
