import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const NAMES = ["", "Calm", "Settling", "Guarded", "Angry", "Furious"];
const WIDTH = 720;
const HEIGHT = 220;
const LEFT = 84;
const RIGHT = 20;
const TOP = 14;
const BOTTOM = 34;

/** The customer's temperature after each reply, opening line first. */
export function TemperatureTrace({ temperatures }: { temperatures: number[] }) {
  if (temperatures.length < 2) return null;

  const first = temperatures[0];
  const last = temperatures[temperatures.length - 1];
  const peak = Math.max(...temperatures);
  const x = (i: number) =>
    LEFT + (i * (WIDTH - LEFT - RIGHT)) / (temperatures.length - 1);
  const y = (t: number) => TOP + ((5 - t) * (HEIGHT - TOP - BOTTOM)) / 4;
  const points = temperatures.map((t, i) => `${x(i)},${y(t)}`).join(" ");
  // Label every exchange when there's room, otherwise every few.
  const labelEvery = Math.ceil(temperatures.length / 14);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">How their temperature moved</CardTitle>
        <CardDescription>
          {NAMES[first]} at the start
          {peak > first ? `, peaked at ${NAMES[peak]}` : ""}, {NAMES[last]} at
          the end.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            role="img"
            aria-label={`Customer temperature by exchange: ${temperatures.join(", ")} (1 calm, 5 furious).`}
            className="h-auto w-full min-w-[480px]"
          >
            {[1, 2, 3, 4, 5].map((t) => (
              <g key={t}>
                <line
                  x1={LEFT}
                  x2={WIDTH - RIGHT}
                  y1={y(t)}
                  y2={y(t)}
                  className="stroke-border"
                  strokeWidth={1}
                />
                <text
                  x={LEFT - 10}
                  y={y(t) + 4}
                  textAnchor="end"
                  className="fill-muted-foreground font-mono text-[11px]"
                >
                  {t} {NAMES[t]}
                </text>
              </g>
            ))}
            {temperatures.map((_, i) =>
              i % labelEvery === 0 || i === temperatures.length - 1 ? (
                <text
                  key={i}
                  x={x(i)}
                  y={HEIGHT - 10}
                  textAnchor="middle"
                  className="fill-muted-foreground font-mono text-[11px]"
                >
                  {i === 0 ? "Open" : i}
                </text>
              ) : null,
            )}
            <polyline
              points={points}
              fill="none"
              className="stroke-primary"
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
            {temperatures.map((t, i) => (
              <circle
                key={i}
                cx={x(i)}
                cy={y(t)}
                r={i === temperatures.length - 1 ? 5.5 : 3.5}
                className="fill-primary"
              />
            ))}
          </svg>
        </div>
      </CardContent>
    </Card>
  );
}
