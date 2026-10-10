"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Phone, Plus, RefreshCw, X } from "lucide-react";
import { trackEvent } from "@/lib/analytics/umami";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getInitials } from "@/components/session/voice-call/call-state";
import {
  BriefItems,
  DISCLOSURE_OPTIONS,
  RcaFindings,
  SectionLabel,
  Timeline,
} from "./BriefContent";
import type { Difficulty, Mode } from "@/types/session";
import {
  ESCALATION_ROLE_LABELS,
  type BriefItem,
  type Disclosure,
  type EscalationBrief,
  type RcaFinding,
} from "@/types/escalation";

type EditableSection = "canOffer" | "dont" | "rca";

const MODE_LABEL: Record<Mode, string> = {
  TEXT: "Text chat",
  AUDIO: "Voice",
  VIDEO: "Video avatar",
};

interface BriefReviewProps {
  sessionId: string;
  contextSeed: string;
  difficulty: Difficulty;
  mode: Mode;
  durationMinutes: number | null;
  brief: EscalationBrief;
  customer: {
    name: string;
    occupation: string;
    company: string;
    imageUrl: string | null;
  };
}

/** Step 2 of an escalation: read and adjust the brief, then join the call. */
export function BriefReview({
  sessionId,
  contextSeed,
  difficulty,
  mode,
  durationMinutes,
  brief: initialBrief,
  customer,
}: BriefReviewProps) {
  const router = useRouter();
  const [brief, setBrief] = useState(initialBrief);
  const [editing, setEditing] = useState<EditableSection | null>(null);
  const [draftItems, setDraftItems] = useState<BriefItem[]>([]);
  const [draftRca, setDraftRca] = useState<RcaFinding[]>([]);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<"regenerating" | "joining" | null>(null);
  const [error, setError] = useState("");

  function startEditing(section: EditableSection) {
    setError("");
    setEditing(section);
    if (section === "rca") setDraftRca(brief.rca.map((f) => ({ ...f })));
    else setDraftItems(brief[section].map((item) => ({ ...item })));
  }

  async function save() {
    if (!editing) return;
    const next = { canOffer: brief.canOffer, dont: brief.dont, rca: brief.rca };
    if (editing === "rca") {
      const rca = draftRca.filter((f) => f.section.trim() && f.finding.trim());
      if (rca.length === 0) {
        setError("Keep at least one finding in the RCA.");
        return;
      }
      next.rca = rca;
    } else {
      next[editing] = draftItems.filter((item) => item.text.trim());
    }

    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/sessions/${sessionId}/brief`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Couldn't save");
      setBrief((await res.json()).brief);
      setEditing(null);
      trackEvent("brief_edited", { section: editing });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the brief");
    } finally {
      setSaving(false);
    }
  }

  async function regenerate() {
    setBusy("regenerating");
    setError("");
    setEditing(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/regenerate`, {
        method: "POST",
      });
      if (!res.ok) throw new Error((await res.json()).error || "Couldn't regenerate");
      trackEvent("brief_regenerated");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't regenerate the incident");
    } finally {
      setBusy(null);
    }
  }

  async function join() {
    setBusy("joining");
    setError("");
    try {
      const res = await fetch(`/api/sessions/${sessionId}/start`, {
        method: "POST",
      });
      if (!res.ok) throw new Error((await res.json()).error || "Couldn't start the call");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the call");
      setBusy(null);
    }
  }

  const sectionControls = (section: EditableSection) =>
    editing === section ? (
      <div className="flex gap-1.5">
        <Button size="xs" variant="ghost" onClick={() => setEditing(null)} disabled={saving}>
          Cancel
        </Button>
        <Button size="xs" onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    ) : (
      <Button
        size="xs"
        variant="ghost"
        className="text-primary"
        onClick={() => startEditing(section)}
        disabled={editing !== null || busy !== null}
      >
        Edit
      </Button>
    );

  return (
    <div className="container mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8 animate-fade-in-up">
      <div className="flex flex-col gap-1.5">
        <span className="font-mono text-[11px] tracking-widest text-primary uppercase">
          Incident escalation · Step 2 of 3
        </span>
        <h1 className="text-3xl font-bold tracking-tight">Before the call</h1>
        <p className="max-w-2xl text-muted-foreground">
          We generated this incident and your brief from your description. Fix
          anything that doesn&apos;t match how your company works, then join
          the call. The brief stays open during it.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="relative min-w-0">
          {busy === "regenerating" && (
            <div
              role="status"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-xl bg-background/85 backdrop-blur-sm"
            >
              <div className="size-10 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
              <p className="font-medium">Writing a new incident…</p>
              <p className="text-sm text-muted-foreground">This takes about a minute.</p>
            </div>
          )}
          <CardHeader className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-0.5">
                <SectionLabel className="text-muted-foreground">Incident brief</SectionLabel>
                <span className="line-clamp-1 text-xs text-muted-foreground">
                  From your description: “{contextSeed}” ·{" "}
                  <span className="font-medium">fictional</span>
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link
                    href={`/session/new?scenario=ESCALATION&seed=${encodeURIComponent(contextSeed)}`}
                  >
                    Edit description
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={regenerate}
                  disabled={busy !== null || editing !== null}
                >
                  <RefreshCw className="size-3.5" />
                  Regenerate
                </Button>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <h2 className="text-xl font-semibold text-balance">{brief.title}</h2>
              <p className="text-sm leading-relaxed">{brief.summary}</p>
            </div>
          </CardHeader>

          <CardContent>
            <Tabs defaultValue="brief" className="gap-5">
              <TabsList>
                <TabsTrigger value="brief">Brief</TabsTrigger>
                <TabsTrigger value="rca">Preliminary RCA</TabsTrigger>
              </TabsList>

              <TabsContent value="brief" className="flex flex-col gap-6">
                <div className="flex flex-col gap-2">
                  <SectionLabel className="text-muted-foreground">Timeline</SectionLabel>
                  <Timeline brief={brief} />
                </div>
                <div className="grid gap-6 md:grid-cols-2">
                  <section className="flex min-w-0 flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <SectionLabel className="text-emerald-700 dark:text-emerald-400">
                        You can
                      </SectionLabel>
                      {sectionControls("canOffer")}
                    </div>
                    {editing === "canOffer" ? (
                      <ItemsEditor items={draftItems} onChange={setDraftItems} addLabel="Add an offer" />
                    ) : (
                      <BriefItems items={brief.canOffer} />
                    )}
                  </section>
                  <section className="flex min-w-0 flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <SectionLabel className="text-red-700 dark:text-red-400">Don&apos;t</SectionLabel>
                      {sectionControls("dont")}
                    </div>
                    {editing === "dont" ? (
                      <ItemsEditor items={draftItems} onChange={setDraftItems} addLabel="Add a rule" />
                    ) : (
                      <BriefItems items={brief.dont} />
                    )}
                  </section>
                </div>
              </TabsContent>

              <TabsContent value="rca" className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-muted-foreground">
                    Internal draft. Explain what&apos;s shareable, say plainly
                    what&apos;s unconfirmed, and neither share nor deny what&apos;s
                    internal.
                  </p>
                  {sectionControls("rca")}
                </div>
                {editing === "rca" ? (
                  <RcaEditor findings={draftRca} onChange={setDraftRca} />
                ) : (
                  <RcaFindings rca={brief.rca} />
                )}
              </TabsContent>
            </Tabs>

            <p className="mt-6 border-t pt-4 text-xs text-muted-foreground">
              The debrief checks what you promise against this brief, and what
              you say about the cause against the RCA. Items marked{" "}
              <span className="font-mono">assumed</span> are guesses about your
              company&apos;s policy; editing one confirms it.
            </p>
          </CardContent>
        </Card>

        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader>
              <SectionLabel className="text-muted-foreground">Who you&apos;re meeting</SectionLabel>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <Avatar className="size-14 border">
                  {customer.imageUrl && (
                    <AvatarImage src={customer.imageUrl} alt={customer.name} />
                  )}
                  <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                    {getInitials(customer.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-col">
                  <span className="font-semibold">{customer.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {customer.occupation}, {customer.company}
                  </span>
                </div>
              </div>
              <p className="text-sm leading-relaxed">{brief.customerIntro}</p>
              <p className="text-xs text-muted-foreground">
                The rest of their story comes out in the call, or in the debrief.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
              <span className="text-muted-foreground">Your role</span>
              <span>{ESCALATION_ROLE_LABELS[brief.role]}</span>
              <span className="text-muted-foreground">Difficulty</span>
              <span className="capitalize">{difficulty.toLowerCase()}</span>
              <span className="text-muted-foreground">Mode</span>
              <span>{MODE_LABEL[mode]}</span>
              <span className="text-muted-foreground">Timing</span>
              <span>
                {durationMinutes === null
                  ? "Untimed"
                  : `${durationMinutes} min, from when you join`}
              </span>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <Button asChild variant="outline">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
        <Button onClick={join} disabled={busy !== null || editing !== null}>
          <Phone className="size-4" />
          {busy === "joining" ? "Joining…" : "Join call"}
        </Button>
      </div>
    </div>
  );
}

function ItemsEditor({
  items,
  onChange,
  addLabel,
}: {
  items: BriefItem[];
  onChange: (items: BriefItem[]) => void;
  addLabel: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-1">
          <Textarea
            value={item.text}
            aria-label={`Item ${i + 1}`}
            // Editing an assumed item confirms it as the company's real policy.
            onChange={(e) =>
              onChange(
                items.map((it, j) =>
                  j === i ? { text: e.target.value, assumed: false } : it,
                ),
              )
            }
            rows={2}
            className="min-h-0 resize-none text-sm"
          />
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Remove item ${i + 1}`}
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            <X className="size-4" />
          </Button>
        </div>
      ))}
      <Button
        size="xs"
        variant="ghost"
        className="self-start text-primary"
        onClick={() => onChange([...items, { text: "", assumed: false }])}
      >
        <Plus className="size-3.5" />
        {addLabel}
      </Button>
    </div>
  );
}

function RcaEditor({
  findings,
  onChange,
}: {
  findings: RcaFinding[];
  onChange: (findings: RcaFinding[]) => void;
}) {
  const update = (i: number, patch: Partial<RcaFinding>) =>
    onChange(findings.map((f, j) => (j === i ? { ...f, ...patch } : f)));

  return (
    <div className="flex flex-col gap-4">
      {findings.map((finding, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-lg border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={finding.section}
              aria-label={`Finding ${i + 1} section`}
              onChange={(e) => update(i, { section: e.target.value })}
              className="h-8 min-w-0 flex-1 text-sm font-medium"
            />
            <select
              value={finding.disclosure}
              aria-label={`Finding ${i + 1} disclosure`}
              onChange={(e) => update(i, { disclosure: e.target.value as Disclosure })}
              className="h-8 rounded-md border bg-background px-2 text-sm"
            >
              {DISCLOSURE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={`Remove finding ${i + 1}`}
              onClick={() => onChange(findings.filter((_, j) => j !== i))}
            >
              <X className="size-4" />
            </Button>
          </div>
          <Textarea
            value={finding.finding}
            aria-label={`Finding ${i + 1}`}
            onChange={(e) => update(i, { finding: e.target.value })}
            rows={2}
            className="resize-none text-sm"
          />
        </div>
      ))}
      <Button
        size="xs"
        variant="ghost"
        className="self-start text-primary"
        onClick={() =>
          onChange([...findings, { section: "", finding: "", disclosure: "SHAREABLE" }])
        }
      >
        <Plus className="size-3.5" />
        Add a finding
      </Button>
    </div>
  );
}
