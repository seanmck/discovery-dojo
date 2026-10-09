import type {
  BriefItem,
  Disclosure,
  EscalationBrief,
  RcaFinding,
} from "@/types/escalation";

/** "page" for the app's own surfaces; "call" for the light panel in a voice call. */
export type BriefVariant = "page" | "call";

const TONE = {
  page: { muted: "text-muted-foreground", border: "border-border" },
  call: { muted: "text-(--vc-panel-muted)", border: "border-(--vc-panel-border)" },
} as const;

const DISCLOSURE: Record<Disclosure, { label: string; className: string }> = {
  SHAREABLE: {
    label: "Shareable",
    className: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  },
  UNCONFIRMED: {
    label: "Unconfirmed",
    className: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  INTERNAL: {
    label: "Internal only",
    className: "bg-red-500/12 text-red-700 dark:text-red-400",
  },
};

export const DISCLOSURE_OPTIONS = (
  Object.keys(DISCLOSURE) as Disclosure[]
).map((value) => ({ value, label: DISCLOSURE[value].label }));

export function DisclosureChip({ disclosure }: { disclosure: Disclosure }) {
  const { label, className } = DISCLOSURE[disclosure];
  return (
    <span
      className={`inline-flex flex-none items-center rounded px-1.5 py-px font-mono text-[11px] font-medium whitespace-nowrap ${className}`}
    >
      {label}
    </span>
  );
}

export function AssumedTag() {
  return (
    <span
      className="ml-1.5 inline-flex rounded bg-amber-500/15 px-1.5 py-px align-middle font-mono text-[10px] font-medium text-amber-800 dark:text-amber-300"
      title="Company policy the generator had to guess. Check it matches yours."
    >
      assumed
    </span>
  );
}

export function SectionLabel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`text-[11px] font-semibold tracking-wider uppercase ${className}`}
    >
      {children}
    </span>
  );
}

export function BriefItems({
  items,
  variant = "page",
}: {
  items: BriefItem[];
  variant?: BriefVariant;
}) {
  if (items.length === 0) {
    return <p className={`text-sm ${TONE[variant].muted}`}>None</p>;
  }
  return (
    <ul className="flex list-disc flex-col gap-1 pl-4 text-sm">
      {items.map((item, i) => (
        <li key={i}>
          {item.text}
          {item.assumed && <AssumedTag />}
        </li>
      ))}
    </ul>
  );
}

export function Timeline({
  brief,
  variant = "page",
}: {
  brief: EscalationBrief;
  variant?: BriefVariant;
}) {
  return (
    <div className="flex flex-col gap-2">
      <ol className="flex flex-col gap-1.5 text-sm">
        {brief.timeline.map((entry, i) => (
          <li key={i} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-2">
            <span className={`font-mono text-xs tabular-nums ${TONE[variant].muted} pt-0.5`}>
              {entry.time}
            </span>
            <span>{entry.event}</span>
          </li>
        ))}
      </ol>
      <p className={`text-xs ${TONE[variant].muted}`}>{brief.when}</p>
    </div>
  );
}

export function RcaFindings({
  rca,
  variant = "page",
}: {
  rca: RcaFinding[];
  variant?: BriefVariant;
}) {
  return (
    <ul className={`flex flex-col divide-y ${variant === "call" ? "divide-(--vc-panel-border)" : "divide-border"}`}>
      {rca.map((finding, i) => (
        <li key={i} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">{finding.section}</span>
            <DisclosureChip disclosure={finding.disclosure} />
          </div>
          <p className="text-sm leading-relaxed">{finding.finding}</p>
        </li>
      ))}
    </ul>
  );
}
