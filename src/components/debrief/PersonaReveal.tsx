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
import { Briefcase, Eye, EyeOff } from "lucide-react";

interface PersonaRevealProps {
  persona: Persona;
  annotations: string[];
  imageUrl: string | null;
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

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              {imageUrl && (
                <AvatarImage src={imageUrl} alt={persona.name} />
              )}
              <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                {getInitials(persona.name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle>{persona.name}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {persona.age} years old
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Basic info */}
          <div className="flex items-center gap-2 text-sm">
            <Briefcase className="h-4 w-4 text-muted-foreground" />
            <span>
              {persona.occupation} at {persona.company}
            </span>
            <Badge variant="outline">{persona.industry}</Badge>
          </div>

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
