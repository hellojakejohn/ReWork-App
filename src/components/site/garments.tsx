// Line-art garments for the landing page: the moving jobs rack and the "Who's job hunting?"
// cards. One 120x150 box each; the hanger is optional. Pure SVG, safe in server and client
// components. `garmentFor` maps a job title to the garment its work would wear.

export type GarmentKind =
  | "shirt" | "jacket" | "bagged" | "dress" | "scrubs" | "chef" | "hoodie"
  | "apron" | "overalls" | "polo" | "trench" | "vest"
  // card-only pieces
  | "gown" | "halfway" | "apronshirt"

export const RACK_KINDS: GarmentKind[] = ["shirt", "jacket", "bagged", "dress", "scrubs", "chef", "hoodie", "apron", "overalls", "polo", "trench", "vest"]

const RULES: [RegExp, GarmentKind][] = [
  [/nurse|therap|medic|clinic|physician|patient|dental|pharmac|caregiver|health aide|paramedic/i, "scrubs"],
  [/\bcook\b|chef|kitchen|restaurant|culinary|baker|bakery|catering/i, "chef"],
  [/engineer|developer|software|\bdata\b|devops|machine learning|programmer|security|\bit\b|\bsre\b|full.?stack|front.?end|back.?end/i, "hoodie"],
  [/barista|retail|\bstore\b|cashier|server|bartender|grocery|stocker|merchandis|sales associate/i, "apron"],
  [/technician|mechanic|warehouse|driver|operator|electrician|maintenance|construction|plumb|install|handler|assembl|weld|machinist|forklift/i, "overalls"],
  [/customer|support|success|account manager|representative|service|front desk|receptionist|coordinator|dispatch/i, "polo"],
  [/consultant|attorney|lawyer|legal|analyst|auditor|accountant|research|paralegal|compliance/i, "trench"],
  [/financ|banker|advisor|recruit|broker|underwrit|insurance|loan|\bhr\b|talent|people ops/i, "vest"],
  [/design|marketing|content|writer|editor|creative|brand|social media|copywrit/i, "dress"],
  [/manager|director|executive|\bvp\b|president|head of|officer|account executive|sales|lead\b|principal/i, "jacket"],
]

/** The garment a job title would wear; untitled matches alternate shirt and bagged suit by position. */
export function garmentFor(title: string, index = 0): GarmentKind {
  for (const [re, kind] of RULES) if (re.test(title)) return kind
  return index % 2 === 0 ? "shirt" : "bagged"
}

const sage = "rgb(var(--sage))"

function body(kind: GarmentKind) {
  switch (kind) {
    case "shirt":
      return <path d="M36 40L24 52 14 80l14 6 6-14v56h52V72l6 14 14-6-10-28-12-12-14 6c-6 8-14 8-20 0z" fill={sage} />
    case "jacket":
      return (
        <>
          <path d="M34 40L22 56l-4 62h30l12 10 12-10h30l-4-62-12-16-14 6-12 26-12-26z" fill={sage} />
          <path d="M60 72v46" />
          <circle cx="60" cy="86" r="1.6" fill="currentColor" />
          <circle cx="60" cy="102" r="1.6" fill="currentColor" />
        </>
      )
    case "dress":
      return <path d="M46 40l-8 14 4 12-12 66h60l-12-66 4-12-8-14c-6 10-22 10-28 0z" fill={sage} />
    case "bagged":
      return (
        <>
          <path d="M36 42L24 56l-4 60h26l14 8 14-8h26l-4-60-12-14-12 6-12 24-12-24z" fill={sage} />
          <path d="M26 36h68v108H26z" strokeDasharray="4 3" fill="rgb(var(--text)/0.07)" />
        </>
      )
    case "scrubs":
      return (
        <>
          <path d="M38 40L24 54l-6 22 14 4 4-10v54h48V70l4 10 14-4-6-22-14-14-10 12q-12 10-24 0z" fill={sage} />
          <path d="M66 88h12v12H66z" />
        </>
      )
    case "chef":
      return (
        <>
          <path d="M38 40L22 56l-4 56 12 2 4-38v50h52V76l4 38 12-2-4-56-16-16-22 8z" fill={sage} />
          <path d="M52 50l16 76" />
          {[78, 94, 110].map((y) => <circle key={y} cx={54 + (y - 78) * 0.2} cy={y} r="1.7" fill="currentColor" />)}
        </>
      )
    case "hoodie":
      return (
        <>
          <path d="M34 42L20 56l-4 54 14 2 4-34v44h52V78l4 34 14-2-4-54L86 42Q60 22 34 42z" fill={sage} />
          <path d="M44 44q16 24 32 0" />
          <path d="M54 58v14M66 58v14" />
          <path d="M42 96h36l-4 18H46z" />
        </>
      )
    case "apron":
      return (
        <>
          <path d="M46 38l-4 32h36l-4-32" />
          <path d="M42 70l-8 58h52l-8-58z" fill={sage} />
          <path d="M46 38q14-9 28 0" />
          <path d="M50 98h20v14H50z" />
        </>
      )
    case "overalls":
      return (
        <>
          <path d="M44 66l-4-24M76 66l4-24" />
          <path d="M44 42h32v24H44z" fill={sage} />
          <path d="M38 66h44v14l8 50H66l-6-40-6 40H30l8-50z" fill={sage} />
          <circle cx="48" cy="52" r="1.6" fill="currentColor" />
          <circle cx="72" cy="52" r="1.6" fill="currentColor" />
        </>
      )
    case "polo":
      return (
        <>
          <path d="M36 40L24 52 14 80l14 6 6-14v56h52V72l6 14 14-6-10-28-12-12-12 8H48z" fill={sage} />
          <path d="M48 40l12 16 12-16" />
          <path d="M60 56v22" />
          <circle cx="60" cy="64" r="1.5" fill="currentColor" />
          <circle cx="60" cy="74" r="1.5" fill="currentColor" />
        </>
      )
    case "trench":
      return (
        <>
          <path d="M34 40L22 56l-4 66h34l8 8 8-8h34l-4-66-12-16-12 6-14 30-14-30z" fill={sage} />
          <path d="M30 88h60M60 76v46" />
          <circle cx="53" cy="100" r="1.6" fill="currentColor" />
          <circle cx="67" cy="100" r="1.6" fill="currentColor" />
        </>
      )
    case "vest":
      return (
        <>
          <path d="M40 40l-4 28v54h16l8 10 8-10h16V68l-4-28-10 6-10 26-10-26z" fill={sage} />
          {[88, 100, 112].map((y) => <circle key={y} cx="60" cy={y} r="1.6" fill="currentColor" />)}
        </>
      )
    case "gown":
      return (
        <>
          <path d="M42 40L18 66l6 56h72l6-56-24-26-18 10z" fill={sage} />
          <path d="M60 50v72M42 60l-8 62M78 60l8 62" />
          <path d="M44 24L60 14l16 10-16 8z" fill="currentColor" stroke="none" opacity="0.8" />
        </>
      )
    case "halfway":
      return (
        <>
          <path d="M36 40L24 52 14 80l14 6 6-14v56h26V46c-6 4-14 2-18-6z" fill={sage} />
          <path d="M60 46c6 4 12 6 20 0l12 12 10 28-14-6-6-14v56H60z" strokeDasharray="4 3" />
          <path d="M60 36v100" stroke="rgb(var(--accent))" strokeDasharray="2 4" />
          <path d="M72 70l8 6M76 96l8 4M70 118l10 2" stroke="rgb(var(--accent))" />
        </>
      )
    case "apronshirt":
      return (
        <>
          <path d="M36 40L24 52 14 80l14 6 6-14v56h52V72l6 14 14-6-10-28-12-12-14 6c-6 8-14 8-20 0z" fill={sage} />
          <path d="M60 44v84" />
          <circle cx="68" cy="70" r="1.5" fill="currentColor" />
          <circle cx="68" cy="88" r="1.5" fill="currentColor" />
          <path d="M40 74h20v50H40z" strokeDasharray="4 3" fill="rgb(var(--text)/0.07)" />
        </>
      )
  }
}

export function GarmentArt({ kind, hanger = true, className }: { kind: GarmentKind; hanger?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 120 150" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" className={className} aria-hidden>
      {hanger && (
        <>
          <path d="M60 20v-2.5A6.5 6.5 0 1 0 54.2 8" />
          <path d="M60 20L20 40h80z" />
        </>
      )}
      {body(kind)}
    </svg>
  )
}
