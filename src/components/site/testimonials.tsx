// Landing page: approved testimonials (src/lib/testimonials.ts). Renders nothing until at
// least one is approved, so an empty section never shows.
import { getApprovedTestimonials } from "@/lib/testimonials-server"
import { TESTIMONIAL_QUESTION } from "@/lib/testimonials"

export async function Testimonials({ className = "", heading }: { className?: string; heading?: string }) {
  const items = await getApprovedTestimonials()
  if (items.length === 0) return null
  return (
    <section className={className} aria-label="What people say">
      {heading && <h2 className="font-serif text-2xl font-medium text-text">{heading}</h2>}
      <p className={`text-sm font-semibold text-text-muted ${heading ? "mt-1" : ""}`}>{TESTIMONIAL_QUESTION}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {items.slice(0, 4).map((t) => (
          <figure key={t.id} className="rounded-card bg-surface p-5">
            {t.before && <p className="text-sm text-text-muted">Before: {t.before}</p>}
            <blockquote className="mt-2 text-text">&ldquo;{t.text}&rdquo;</blockquote>
            {t.result && <p className="mt-2 text-sm font-semibold text-text">Result: {t.result}</p>}
            <figcaption className="mt-4 flex items-center gap-3 text-sm text-text-secondary">
              {t.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.avatarUrl} alt="" width={36} height={36} referrerPolicy="no-referrer" className="h-9 w-9 rounded-full object-cover" />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sage font-semibold text-text" aria-hidden>
                  {(t.firstName || "R").slice(0, 1).toUpperCase()}
                </span>
              )}
              <span>
                <span className="font-semibold text-text">{t.firstName || "A ReWork user"}</span>
                {t.role ? `, ${t.role}` : ""}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
