"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@/components/ui/avatar";
import type { Persona } from "@/types/session";
import {
  ESCALATION_LAYER_KEYS,
  ESCALATION_LAYER_LABELS,
  type EscalationPersonaDetails,
} from "@/types/escalation";
import { Briefcase, Eye, EyeOff } from "lucide-react";

interface PersonaRevealProps {
  persona: Persona;
  annotations: string[];
  imageUrl: string | null;
}

function EscalationReveal({
  details,
  story,
}: {
  details: EscalationPersonaDetails;
  story: string;
}) {
  return (
    <>
      <div>
        <div className="mb-2 flex items-center gap-2">
          <Eye className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs font-medium text-muted-foreground uppercase">
            What they demanded first
          </span>
        </div>
        <p className="text-sm">{details.surfaceDemand}</p>
      </div>

      <div>
        <div className="mb-2 flex items-center gap-2">
          <EyeOff className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs font-medium text-muted-foreground uppercase">
            Hidden layers
          </span>
        </div>
        <dl className="space-y-2.5 text-sm">
          {ESCALATION_LAYER_KEYS.map((key) => (
            <div key={key}>
              <dt className="font-medium">{ESCALATION_LAYER_LABELS[key]}</dt>
              <dd className="text-muted-foreground">{details.layers[key]}</dd>
            </div>
          ))}
        </dl>
      </div>

      <Separator />

      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground uppercase">
          How they ran the product
        </p>
        <p className="text-sm leading-relaxed">{details.howTheyRunIt}</p>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground uppercase">
          Their account of the incident
        </p>
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{story}</p>
      </div>
    </>
  );
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function PersonaReveal({ persona, annotations, imageUrl }: PersonaRevealProps) {
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Persona Reveal</h3>

      <Card className="overflow-hidden">
        {/* Hero header */}
        <div className="relative bg-gradient-to-b from-primary/10 to-transparent px-6 pb-6 pt-8">
          <div className="flex flex-col items-center text-center animate-scale-in">
            <Avatar className="h-24 w-24 border-4 border-background shadow-lg mb-3">
              {imageUrl && (
                <AvatarImage src={imageUrl} alt={persona.name} />
              )}
              <AvatarFallback className="bg-primary/10 text-primary text-2xl font-semibold">
                {getInitials(persona.name)}
              </AvatarFallback>
            </Avatar>
            <h2 className="text-2xl font-bold">{persona.name}</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {persona.age} years old
            </p>
            <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
              <Briefcase className="h-4 w-4" />
              <span>{persona.occupation} at {persona.company}</span>
              <Badge variant="outline">{persona.industry}</Badge>
            </div>
          </div>
        </div>

        <CardContent className="space-y-4 pt-4">
          {/* Personality */}
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground uppercase">
              Personality
            </p>
            <div className="flex flex-wrap gap-2">
              {persona.personality.map((trait, i) => (
                <Badge key={i} variant="secondary">
                  {trait}
                </Badge>
              ))}
            </div>
          </div>

          <Separator />

          {persona.escalation ? (
            <EscalationReveal details={persona.escalation} story={persona.specificStory} />
          ) : (
          <>
          {/* Surface Needs */}
          <div>
            <div className="mb-2 flex items-center gap-2">
              <Eye className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase">
                Surface Needs (stated openly)
              </span>
            </div>
            <ul className="list-inside list-disc space-y-1 text-sm">
              {persona.surfaceNeeds.map((need, i) => (
                <li key={i}>{need}</li>
              ))}
            </ul>
          </div>

          {/* Hidden Needs */}
          <div>
            <div className="mb-2 flex items-center gap-2">
              <EyeOff className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground uppercase">
                Hidden Needs (deeper motivations)
              </span>
            </div>
            <ul className="list-inside list-disc space-y-1 text-sm">
              {persona.hiddenNeeds.map((need, i) => (
                <li key={i}>{need}</li>
              ))}
            </ul>
          </div>

          <Separator />

          {/* Story */}
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground uppercase">
              Their Story
            </p>
            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              {persona.specificStory}
            </p>
          </div>

          {/* Contradictions */}
          {persona.contradictions.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground uppercase">
                Contradictions
              </p>
              <ul className="list-inside list-disc space-y-1 text-sm">
                {persona.contradictions.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
          </>
          )}
        </CardContent>
      </Card>

      {/* Annotations */}
      {annotations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              What you uncovered (and missed)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {annotations.map((a, i) => (
                <li key={i} className="text-sm">
                  {a}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
