import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ArrowDown,
  BarChart3,
  Check,
  Layers,
  MessageSquare,
  PenLine,
  Shield,
  Smile,
  User,
  X,
} from "lucide-react";
import { TIMED_DURATION_MINUTES } from "@/types/session";

export const metadata: Metadata = {
  title: "How it works · Discovery Dojo",
  description:
    "How Discovery Dojo's AI customers, difficulty levels, and interview scoring work.",
};

const steps = [
  {
    icon: PenLine,
    title: "Describe what you're exploring",
    description: `Write a sentence or two about the product or problem space. Pick a difficulty, text or voice, and whether to race a ${TIMED_DURATION_MINUTES}-minute clock. Claude builds a customer from your context: a name, a job, a recent story, and needs they won't say out loud. Like a real customer, they may not have the problem you're hoping to find.`,
  },
  {
    icon: MessageSquare,
    title: "Run the interview",
    description: `Ask questions and the customer answers in character. They respond to how you ask: vague questions get vague answers, and leading questions get polite agreement that tells you nothing. End whenever you're ready. In a timed interview, only what you uncover in the first ${TIMED_DURATION_MINUTES} minutes counts.`,
  },
  {
    icon: BarChart3,
    title: "Get your debrief",
    description:
      "See your scorecard, the moments that worked and the ones you missed (with what you could have asked instead), and the full persona reveal: everything the customer was holding back, marked found or missed.",
  },
];

const layers = [
  {
    title: "Surface needs",
    points: "0 points",
    description:
      "What they'll tell anyone who asks. They volunteer these without prompting, so they earn nothing on their own.",
    shade: "bg-primary/5",
    indent: "",
  },
  {
    title: "Their story",
    points: "1 point",
    description:
      "A specific recent experience with real details: dates, names, numbers. They tell it when you ask about a real moment instead of their opinions.",
    shade: "bg-primary/10",
    indent: "sm:ml-6",
  },
  {
    title: "Hidden needs",
    points: "1 point each",
    description:
      "The motivations underneath what they ask for, often ones they can't fully put into words. Each counts only if they actually reveal it to you, not just hint at it.",
    shade: "bg-primary/15",
    indent: "sm:ml-12",
  },
  {
    title: "A contradiction",
    points: "1 point",
    description:
      "Something they say that doesn't square with something they said earlier. You'll only catch it if you're listening closely.",
    shade: "bg-primary/20",
    indent: "sm:ml-18",
  },
];

const difficulties = [
  {
    icon: Smile,
    label: "Friendly",
    color: "text-emerald-500",
    description:
      "Open and talkative. Volunteers information and drops hints when you ask good questions. A good place to learn the format.",
  },
  {
    icon: User,
    label: "Realistic",
    color: "text-amber-500",
    description:
      "Answers what you ask and no more. Vague questions get vague answers, and they may agree with a leading question just to be polite.",
  },
  {
    icon: Shield,
    label: "Tough",
    color: "text-red-500",
    description:
      "Busy and a little impatient. Gives short answers to generic questions, pushes back on leading ones, and only opens up when you show you've been listening.",
  },
];

const skills = [
  {
    title: "Story-Based Questions",
    description:
      "Ask about specific things that happened, not opinions or hypotheticals.",
    tryThis: "Tell me about the last time you had to…",
    avoid: "Would you use a tool that…?",
  },
  {
    title: "Resisting Solutioning",
    description:
      "Stay curious about their world. Don't pitch your idea or describe features.",
    tryThis: "What did you do next?",
    avoid: "What if there were an app that did that for you?",
  },
  {
    title: "Following Emotional Cues",
    description:
      "Notice frustration, relief, or hesitation, and ask about it.",
    tryThis: "You called that week a nightmare. What made it so bad?",
    avoid: "Moving straight on to your next prepared question.",
  },
  {
    title: "Uncovering Latent Needs",
    description:
      "Keep going past the first answer to the motivation underneath it.",
    tryThis: "Why did that matter so much to you?",
    avoid: "Taking the first answer at face value.",
  },
  {
    title: "Question Neutrality",
    description: "Ask open questions that don't suggest the answer you want.",
    tryThis: "How do you feel about the way that works today?",
    avoid: "Don't you think that process is too slow?",
  },
  {
    title: "Listening & Building",
    description:
      "Make each question follow from what they just said, not from your script.",
    tryThis: "You mentioned your manager stepped in. What did that look like?",
    avoid: "Working down a list that ignores their answers.",
  },
];

export default async function HowItWorksPage() {
  const session = await auth();
  const startHref = session ? "/session/new" : "/register";

  return (
    <div className="flex flex-col">
      {/* Intro */}
      <section className="relative overflow-hidden px-4 pt-20 pb-16 text-center">
        <div className="pointer-events-none absolute top-1/2 left-1/2 h-[400px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/8 blur-3xl" />
        <p className="relative mb-3 text-sm font-medium uppercase tracking-wide text-primary animate-fade-in">
          How it works
        </p>
        <h1
          className="relative mx-auto mb-4 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl animate-fade-in-up"
          style={{ animationDelay: "100ms" }}
        >
          Practice the interview before the real one
        </h1>
        <p
          className="relative mx-auto max-w-2xl text-lg text-muted-foreground animate-fade-in-up"
          style={{ animationDelay: "200ms" }}
        >
          Each session is a full discovery interview with an AI customer who
          has a job, a story, and needs they won&apos;t hand you. Here&apos;s
          what happens, and how you&apos;re scored.
        </p>
      </section>

      {/* Steps */}
      <section className="px-4 pb-20">
        <ol className="container mx-auto grid max-w-5xl gap-6 md:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="animate-fade-in-up"
              style={{ animationDelay: `${300 + index * 100}ms` }}
            >
              <Card className="h-full">
                <CardHeader>
                  <div className="mb-2 flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15">
                      <step.icon className="h-5 w-5 text-primary" />
                    </div>
                    <span className="font-mono text-sm text-muted-foreground">
                      Step {index + 1}
                    </span>
                  </div>
                  <CardTitle className="text-lg">{step.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    {step.description}
                  </p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* Layers */}
      <section className="border-t bg-muted/30 px-4 py-20">
        <div className="container mx-auto max-w-3xl">
          <div className="mb-10 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15">
              <Layers className="h-6 w-6 text-primary" />
            </div>
            <h2 className="mb-3 text-3xl font-bold tracking-tight">
              What every customer is holding back
            </h2>
            <p className="text-muted-foreground">
              Every persona has layers. The further down you get, the more you
              learn, and the more your interview is worth.
            </p>
          </div>

          <div className="flex gap-4">
            <div
              className="hidden flex-none flex-col items-center gap-2 pt-2 text-xs font-medium uppercase tracking-wide text-muted-foreground sm:flex"
              aria-hidden="true"
            >
              <span className="[writing-mode:vertical-rl] rotate-180">
                Deeper
              </span>
              <div className="w-px flex-1 bg-gradient-to-b from-border to-primary" />
              <ArrowDown className="h-4 w-4 text-primary" />
            </div>
            <ol className="flex-1 space-y-3">
              {layers.map((layer) => (
                <li
                  key={layer.title}
                  className={`rounded-lg border p-4 ${layer.shade} ${layer.indent}`}
                >
                  <div className="mb-1 flex items-baseline justify-between gap-4">
                    <h3 className="font-semibold">{layer.title}</h3>
                    <span className="flex-none font-mono text-xs text-muted-foreground">
                      {layer.points}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {layer.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Difficulty */}
      <section className="px-4 py-20">
        <div className="container mx-auto max-w-5xl">
          <div className="mb-10 text-center">
            <h2 className="mb-3 text-3xl font-bold tracking-tight">
              Pick your difficulty
            </h2>
            <p className="mx-auto max-w-2xl text-muted-foreground">
              Every customer has the same kinds of layers. Difficulty changes
              how hard they make you work to reach them.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {difficulties.map((d) => (
              <Card key={d.label}>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <d.icon className={`h-5 w-5 ${d.color}`} />
                    <CardTitle className="text-lg">{d.label}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    {d.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Scoring */}
      <section className="border-t bg-muted/30 px-4 py-20">
        <div className="container mx-auto max-w-5xl">
          <div className="mb-10 text-center">
            <h2 className="mb-3 text-3xl font-bold tracking-tight">
              How you&apos;re scored
            </h2>
            <p className="mx-auto max-w-2xl text-muted-foreground">
              Your overall score runs from 1 to 5: half how deep you got, half
              how well you asked. Most people score 2 to 3 on their first few
              interviews.
            </p>
          </div>

          <div className="mb-6 grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Depth: how far you got</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  You earn a point for the story, each hidden need, and a
                  contradiction. Full marks means reaching what a skilled
                  interviewer would: 80% of the customer&apos;s layers.
                </p>
                <p>
                  In a timed text interview the bar drops to 60%, because
                  typing is slower than talking.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  Technique: how you asked
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  Six skills from Teresa Torres&apos; Continuous Discovery
                  Habits, each scored 1 to 5 with quotes from your transcript
                  as evidence.
                </p>
                <p>
                  Depth caps technique: no skill can score more than one point
                  above your depth score, rounded down. Good questions in a
                  conversation that never went anywhere don&apos;t show much.
                </p>
              </CardContent>
            </Card>
          </div>

          <h3 className="mt-14 mb-6 text-center text-xl font-semibold">
            The six technique skills
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {skills.map((skill) => (
              <Card key={skill.title} className="gap-4">
                <CardHeader>
                  <CardTitle className="text-base">{skill.title}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {skill.description}
                  </p>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="flex gap-2">
                    <Check
                      className="mt-0.5 h-4 w-4 flex-none text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>
                      <span className="sr-only">Try: </span>
                      {skill.tryThis}
                    </span>
                  </p>
                  <p className="flex gap-2 text-muted-foreground">
                    <X
                      className="mt-0.5 h-4 w-4 flex-none text-orange-500"
                      aria-hidden="true"
                    />
                    <span>
                      <span className="sr-only">Avoid: </span>
                      {skill.avoid}
                    </span>
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-20 text-center">
        <h2 className="mb-3 text-3xl font-bold tracking-tight">
          Ready to practice?
        </h2>
        <p className="mx-auto mb-8 max-w-xl text-muted-foreground">
          Start with a Friendly customer and a problem space you know well.
        </p>
        <Link href={startHref}>
          <Button size="lg" className="transition-transform hover:scale-[1.02]">
            Start Practicing
          </Button>
        </Link>
      </section>
    </div>
  );
}
