import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { VoiceCallPreview } from "@/components/landing/VoiceCallPreview";
import {
  SampleDepthReached,
  SampleMissedMoment,
} from "@/components/landing/DebriefSamples";
import { Check, X } from "lucide-react";
import { TIMED_DURATION_MINUTES } from "@/types/session";

export const metadata: Metadata = {
  description:
    "Practice customer discovery interviews with AI customers who hold things back, then see what you uncovered, what you missed, and what to ask next time.",
};

// Debrief sections the landing page describes but doesn't picture.
const moreInDebrief = [
  "Six technique scores based on Teresa Torres' Continuous Discovery Habits, with quotes from your transcript as evidence",
  "The full persona reveal: everything they knew and didn't say",
];

export default async function HomePage() {
  const session = await auth();
  const startHref = session ? "/session/new" : "/register";
  // Same runtime flag the setup form uses to offer voice interviews.
  const voiceEnabled = process.env.ENABLE_AUDIO_MODE === "true";

  const setupOptions = [
    {
      title: "Any problem space",
      description:
        "Describe what you're exploring in a sentence or two, and Claude builds a customer who lives in that world.",
    },
    {
      title: "Three difficulties",
      description:
        "Friendly customers drop hints. Realistic ones answer only what you ask. Tough ones are busy and push back on leading questions.",
    },
    voiceEnabled
      ? {
          title: "Text or voice, timed or not",
          description: `Type your questions or ask them out loud. Race a ${TIMED_DURATION_MINUTES}-minute clock, or take as long as you need.`,
        }
      : {
          title: "Timed or untimed",
          description: `Race a ${TIMED_DURATION_MINUTES}-minute clock like a real call, or take as long as you need.`,
        },
    {
      title: "Progress over time",
      description:
        "Your dashboard keeps every debrief and charts your scores across sessions.",
    },
  ];

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="overflow-hidden px-4 pt-16 pb-20 sm:pt-20">
        <div className="container mx-auto grid max-w-6xl grid-cols-1 items-start gap-12 lg:grid-cols-[1fr_1.05fr] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-0">
          <div className="animate-fade-in-up motion-reduce:animate-none">
            <h1 className="mb-6 max-w-xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl xl:text-6xl">
              Real customers are too valuable to practice on
            </h1>
            <p className="mb-8 max-w-lg text-lg text-muted-foreground">
              Interview AI customers who have a job, a recent story, and needs
              they won&apos;t hand you. Then see what you uncovered, what you
              missed, and what to ask next time.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href={startHref}>Start practicing</Link>
              </Button>
              {session ? (
                <Button asChild variant="outline" size="lg">
                  <Link href="/dashboard">Go to dashboard</Link>
                </Button>
              ) : (
                <Button asChild variant="outline" size="lg">
                  <Link href="/login">Sign in</Link>
                </Button>
              )}
              <Link
                href="/how-it-works"
                className="px-2 text-sm font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
              >
                See how it works
              </Link>
            </div>
          </div>

          <div className="relative lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div
              className="pointer-events-none absolute top-1/2 left-1/2 h-[120%] w-[120%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative">
              <VoiceCallPreview />
            </div>
          </div>

          <p className="-mt-6 max-w-sm border-l-2 border-primary/40 pl-4 text-sm text-muted-foreground lg:col-start-1 lg:row-start-2 lg:mt-10 lg:self-end">
            Seven minutes into a voice interview. You asked how Saturday&apos;s
            outage felt, not just what broke, and Nadia is telling you
            something she&apos;d never put in a feature request.
          </p>
        </div>
      </section>

      {/* Same customer, two questions */}
      <section className="border-y bg-muted/30 px-4 py-20 lg:py-24">
        <div className="container mx-auto max-w-6xl">
          <div className="mb-12 grid gap-4 md:grid-cols-2 md:items-start md:gap-6">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Customers answer the question you asked
            </h2>
            <p className="text-lg text-muted-foreground">
              Ask whether they&apos;d use your idea and they&apos;ll politely
              say yes. Ask about the last time it happened and they&apos;ll tell
              you, and that&apos;s where the real needs are.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex flex-col rounded-xl border bg-background p-6 sm:p-8">
              <p className="mb-4 flex items-center gap-2 text-sm font-medium text-orange-600 dark:text-orange-400">
                <X className="h-4 w-4" aria-hidden="true" />
                A leading question
              </p>
              <p className="mb-6 text-lg text-muted-foreground">
                &ldquo;Would you use a tool that automatically detects flaky
                tests?&rdquo;
              </p>
              <blockquote className="mb-8 text-2xl font-medium leading-snug">
                &ldquo;Yeah, probably. Flaky tests are annoying.&rdquo;
              </blockquote>
              <p className="mt-auto border-t pt-4 text-sm text-muted-foreground">
                Polite agreement. Nothing you can build on.
              </p>
            </div>

            <div className="flex flex-col rounded-xl border bg-background p-6 sm:p-8">
              <p className="mb-4 flex items-center gap-2 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="h-4 w-4" aria-hidden="true" />
                A question about a real moment
              </p>
              <p className="mb-6 text-lg text-muted-foreground">
                &ldquo;Tell me about the last time a flaky test blocked a
                merge.&rdquo;
              </p>
              <blockquote className="mb-8 text-2xl font-medium leading-snug">
                &ldquo;Wednesday. I had a one-line fix for a billing bug, and
                the integration suite failed three times on a checkout test
                that has nothing to do with billing. I hit retry until it went
                green. Took two hours. Nobody owns that test anymore, so
                everyone just retries.&rdquo;
              </blockquote>
              <p className="mt-auto border-t pt-4 text-sm text-muted-foreground">
                A real moment, with three threads to pull on.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Debrief */}
      <section className="px-4 py-20 lg:py-24">
        <div className="container mx-auto max-w-6xl">
          <div className="mb-12 grid gap-4 md:grid-cols-2 md:items-start md:gap-6">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Find out what you missed
            </h2>
            <p className="text-lg text-muted-foreground">
              Every customer is holding something back. When you end the
              interview, your debrief shows how far you got and where a
              different question would have opened them up.
            </p>
          </div>

          <div className="grid items-start gap-6 md:grid-cols-2">
            <SampleDepthReached />
            <div className="space-y-8">
              <SampleMissedMoment />
              <ul className="space-y-4">
                {moreInDebrief.map((item) => (
                  <li key={item} className="flex gap-3">
                    <Check
                      className="mt-1 h-4 w-4 flex-none text-primary"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Setup options */}
      <section className="border-t px-4 py-20">
        <div className="container mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="text-3xl font-bold tracking-tight">
            Set it up like the interview you&apos;re preparing for
          </h2>
          <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {setupOptions.map((option) => (
              <div key={option.title}>
                <dt className="mb-1 font-semibold">{option.title}</dt>
                <dd className="text-muted-foreground">{option.description}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t bg-muted/30 px-4 py-20 text-center">
        <h2 className="mb-3 text-3xl font-bold tracking-tight">
          Try it on the problem you&apos;re working on
        </h2>
        <p className="mx-auto mb-8 max-w-xl text-muted-foreground">
          Describe what you&apos;re exploring, pick a difficulty, and start
          asking.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link href={startHref}>Start practicing</Link>
          </Button>
          <Button asChild variant="ghost" size="lg">
            <Link href="/how-it-works">See how it works</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
