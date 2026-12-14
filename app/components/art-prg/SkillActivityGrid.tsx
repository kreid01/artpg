import { useMemo } from "react";
import { useQuery } from "convex/react";
import { api } from "convex/_generated/api";
import type { Id } from "convex/_generated/dataModel";

type Props = {
  projectId: Id<"projects">;
  projectName: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const dateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export function SkillActivityGrid({ projectId, projectName }: Props) {
  const { startDate, desktopDays, mobileDays } = useMemo(() => {
    const today = startOfDay(new Date());
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + (6 - today.getDay()));

    const startDate = new Date(endOfWeek);
    startDate.setDate(endOfWeek.getDate() - (52 * 7 + 6));

    return {
      startDate,
      desktopDays: Array.from({ length: 53 * 7 }, (_, index) => {
        const date = new Date(startDate);
        date.setDate(startDate.getDate() + index);
        return date;
      }),
      mobileDays: Array.from({ length: 14 * 7 }, (_, index) => {
        const date = new Date(endOfWeek);
        date.setDate(endOfWeek.getDate() - (14 * 7 - 1) + index);
        return date;
      }),
    };
  }, []);

  const reps = useQuery(api.projects.getCompletedRepActivity, {
    projectId,
    completedAfter: startDate.getTime(),
  });

  const xpByDay = useMemo(() => {
    const xp = new Map<string, number>();
    for (const rep of reps ?? []) {
      if (!rep.completedAt) continue;
      const key = dateKey(new Date(rep.completedAt));
      xp.set(key, (xp.get(key) ?? 0) + rep.xpValue);
    }
    return xp;
  }, [reps]);

  const maxXp = Math.max(1, ...xpByDay.values());
  const today = startOfDay(new Date());
  const formatDate = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const colourFor = (xp: number, date: Date) => {
    if (date > today) return "bg-[#11161c]";
    if (xp === 0) return "bg-[#28313d]";

    const intensity = xp / maxXp;
    if (intensity <= 0.25) return "bg-cyan-900";
    if (intensity <= 0.5) return "bg-cyan-700";
    if (intensity <= 0.75) return "bg-cyan-500";
    return "bg-cyan-300";
  };

  return (
    <section className="rounded-2xl border border-[#303a47] bg-[#121820] p-4 shadow-[0_0_20px_rgba(0,0,0,.16)] sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-100">{projectName}</h2>
          <p className="mt-1 text-xs text-slate-500"><span className="sm:hidden">Recent</span><span className="hidden sm:inline">Yearly</span> XP activity</p>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-slate-500" aria-label="Activity intensity: less to more">
          <span>Less</span>
          {["bg-[#28313d]", "bg-cyan-900", "bg-cyan-700", "bg-cyan-500", "bg-cyan-300"].map((colour) => (
            <span key={colour} className={`h-2.5 w-2.5 rounded-sm ${colour}`} />
          ))}
          <span>More</span>
        </div>
      </div>

      <ActivitySquares
        days={mobileDays}
        xpByDay={xpByDay}
        today={today}
        formatDate={formatDate}
        colourFor={colourFor}
        className="mt-4 grid grid-flow-col grid-rows-7 gap-1 sm:hidden"
      />
      <div className="mt-4 hidden overflow-x-auto pb-1 sm:block">
        <ActivitySquares
          days={desktopDays}
          xpByDay={xpByDay}
          today={today}
          formatDate={formatDate}
          colourFor={colourFor}
          className="grid min-w-max grid-flow-col grid-rows-7 gap-1"
        />
      </div>
    </section>
  );
}

function ActivitySquares({
  days,
  xpByDay,
  today,
  formatDate,
  colourFor,
  className,
}: {
  days: Date[];
  xpByDay: Map<string, number>;
  today: Date;
  formatDate: Intl.DateTimeFormat;
  colourFor: (xp: number, date: Date) => string;
  className: string;
}) {
  return (
    <div className={className}>
      {days.map((date) => {
        const xp = xpByDay.get(dateKey(date)) ?? 0;
        const isFuture = date > today;
        const label = isFuture
          ? `${formatDate.format(date)}: upcoming`
          : `${formatDate.format(date)}: ${xp.toLocaleString()} XP earned`;

        return (
          <div
            key={dateKey(date)}
            title={label}
            aria-label={label}
            className={`h-4 w-4 rounded-sm transition-colors sm:h-3.5 sm:w-3.5 ${colourFor(xp, date)}`}
          />
        );
      })}
    </div>
  );
}
