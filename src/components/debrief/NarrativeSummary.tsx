"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface NarrativeSummaryProps {
  summary: string;
}

export function NarrativeSummary({ summary }: NarrativeSummaryProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Coach&apos;s Notes</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{summary}</p>
      </CardContent>
    </Card>
  );
}
