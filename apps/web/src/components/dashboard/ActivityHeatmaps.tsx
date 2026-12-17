import { enumerateDays, formatCount, formatTokens, makeWindow } from "@t3tools/shared/usageFormat";
import { plural, useGT, useLocale } from "gt-react";
import { useState } from "react";

import { Toggle, ToggleGroup } from "../ui/toggle-group";

const WEEKS = 53;
const CELL = 13;
const GUTTER = 28;
const HEADER = 14;
const WIDTH = GUTTER + WEEKS * CELL;
const HEIGHT = HEADER + 7 * CELL;
const LEVEL_OPACITY = [0, 0.3, 0.5, 0.75, 1];

type ActivityDays = ReadonlyArray<{ day: string; value: number; level: number }>;
type ActivityWindow = ReturnType<typeof makeWindow>;

function Heatmap({
  days,
  label,
  onHover,
}: {
  days: ActivityDays;
  label: string;
  onHover: (day: string | null) => void;
}) {
  const locale = useLocale();
  const month = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  return (
    // Reversed, so a narrow window opens on the latest weeks.
    <div className="flex flex-row-reverse overflow-x-auto">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={label}
        className="w-full min-w-160 shrink-0"
        onPointerOver={(event) => onHover((event.target as SVGElement).getAttribute("data-day"))}
        onPointerLeave={() => onHover(null)}
      >
        <g className="fill-muted-foreground text-4xs">
          {[1, 3, 5].map((row) => (
            <text key={row} x={0} y={HEADER + row * CELL + 9}>
              {weekday.format(new Date(`${days[row]!.day}T00:00:00Z`))}
            </text>
          ))}
          {Array.from({ length: WEEKS - 1 }, (_, week) => {
            const first = days[week * 7]!.day;
            const previous = days[(week - 1) * 7]?.day;
            // The first column is labelled only when its month has room before the next label.
            const changed = previous
              ? previous.slice(0, 7) !== first.slice(0, 7)
              : first.slice(0, 7) === days[14]!.day.slice(0, 7);
            return (
              changed && (
                <text key={first} x={GUTTER + week * CELL} y={9}>
                  {month.format(new Date(`${first}T00:00:00Z`))}
                </text>
              )
            );
          })}
        </g>
        {days.map(({ day, level }, index) => (
          <rect
            key={day}
            data-day={day}
            x={GUTTER + Math.floor(index / 7) * CELL}
            y={HEADER + (index % 7) * CELL}
            width={CELL - 2}
            height={CELL - 2}
            rx={2.5}
            className={level ? "fill-current" : "fill-foreground/8"}
            fillOpacity={level ? LEVEL_OPACITY[level] : undefined}
          />
        ))}
      </svg>
    </div>
  );
}

function ActivityPanel({
  title,
  color,
  days,
  describe,
}: {
  title: string;
  color: string;
  days: ActivityDays;
  describe: (value: number) => string;
}) {
  const gt = useGT();
  const locale = useLocale();
  const [hovered, setHovered] = useState<string | null>(null);
  const total = describe(days.reduce((sum, { value }) => sum + value, 0));
  const inLastYear = gt`${{ total }} in the last year`;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  return (
    <div className="flex flex-col gap-4 @3xl:min-h-36 @3xl:flex-row">
      <div className="flex flex-col gap-1.5 text-xs @3xl:w-52 @3xl:shrink-0">
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="font-medium tabular-nums">
          {hovered
            ? `${date.format(new Date(`${hovered}T00:00:00Z`))} · ${describe(
                days.find(({ day }) => day === hovered)?.value ?? 0,
              )}`
            : inLastYear}
        </p>
        <p className="text-muted-foreground">{gt`Sample data`}</p>
      </div>
      <div className={`min-w-0 flex-1 ${color}`}>
        <Heatmap days={days} label={`${title}: ${inLastYear}`} onHover={setHovered} />
        <div className="mt-2 flex items-center justify-end gap-1 text-xs">
          <span className="me-1 text-muted-foreground">{gt`Less`}</span>
          {LEVEL_OPACITY.map((opacity) => (
            <span
              key={opacity}
              className={`size-2.5 rounded-xs ${opacity ? "bg-current" : "bg-foreground/8"}`}
              style={opacity ? { opacity } : undefined}
            />
          ))}
          <span className="ms-1 text-muted-foreground">{gt`More`}</span>
        </div>
      </div>
    </div>
  );
}

const SOURCES = [
  {
    id: "codex",
    label: "Codex",
    color: "text-violet-500 dark:text-violet-400",
    seed: 11,
    unit: 240_000,
  },
  {
    id: "claude",
    label: "Claude",
    color: "text-blue-500 dark:text-blue-400",
    seed: 31,
    unit: 180_000,
  },
  { id: "github", label: "GitHub", color: "text-green-600 dark:text-green-400", seed: 73, unit: 1 },
] as const;

type Source = (typeof SOURCES)[number];

function sampleActivity(window: ActivityWindow, { seed, unit }: Source): ActivityDays {
  return enumerateDays(window.sinceDay, window.untilDay).map((day) => {
    const dayNumber = Date.parse(day) / 86_400_000;
    const mixed = Math.imul(dayNumber ^ seed, 0x45d9f3b);
    const sample = (mixed ^ (mixed >>> 16)) >>> 0;
    const level = Math.max(0, (sample % 7) - 2);
    return { day, level, value: level * unit };
  });
}

export function ActivityHeatmaps({ now }: { now: number }) {
  const gt = useGT();
  const locale = useLocale();
  const [source, setSource] = useState<Source>(SOURCES[1]);
  // Align the first column with Sunday and end the last column on the current day.
  const window = makeWindow((WEEKS - 1) * 7 + new Date(now).getDay() + 1, new Date(now));
  const titles = {
    claude: gt`Claude activity`,
    codex: gt`Codex activity`,
    github: gt`GitHub activity`,
  };
  const describe = (count: number) =>
    source.id === "github"
      ? gt`${{ count: formatCount(count, locale) }} ${plural({ n: count }, { one: "contribution", other: "contributions" })}`
      : gt`${{ count: formatTokens(count, locale) }} tokens`;
  return (
    <section className="@container rounded-xl border border-border/60 bg-card p-4 text-card-foreground dark:bg-foreground/5">
      <div className="mb-4 flex justify-center">
        <ToggleGroup
          aria-label={gt`Activity source`}
          value={[source.id]}
          onValueChange={([next]) => {
            const chosen = SOURCES.find(({ id }) => id === next);
            if (chosen) setSource(chosen);
          }}
        >
          {SOURCES.map(({ id, label }) => (
            <Toggle key={id} value={id}>
              {label}
            </Toggle>
          ))}
        </ToggleGroup>
      </div>
      <ActivityPanel
        key={source.id}
        title={titles[source.id]}
        color={source.color}
        days={sampleActivity(window, source)}
        describe={describe}
      />
    </section>
  );
}
