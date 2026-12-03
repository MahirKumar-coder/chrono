import { formatDuration } from '../hooks/useTaskTimer';

export function DailySummary({ summary, isLoading }) {
  if (isLoading && !summary) {
    return (
      <div className="bg-white border border-neutral-200 rounded-md p-6 text-xs font-mono text-neutral-400">
        Loading daily summary...
      </div>
    );
  }

  if (!summary) return null;

  const {
    totalDurationToday = 0,
    tasksWorkedToday = [],
    taskCounts = {},
    last7Days = [],
  } = summary;

  const maxDailyDuration = Math.max(
    1,
    ...last7Days.map((day) => day.totalDuration || 0)
  );

  return (
    <aside className="space-y-4">
      {/* KPI Strip */}
      <div className="bg-white border border-neutral-200 rounded-md divide-y divide-neutral-200">
        <div className="p-4">
          <div className="text-xs font-mono uppercase tracking-wider text-neutral-400">
            Tracked Today
          </div>
          <div className="mt-1 text-2xl font-mono font-semibold tabular-nums text-neutral-950">
            {formatDuration(totalDurationToday)}
          </div>
        </div>

        <div className="grid grid-cols-3 divide-x divide-neutral-200">
          <div className="p-4">
            <div className="text-xs font-mono uppercase tracking-wider text-neutral-400">
              Completed
            </div>
            <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-neutral-950">
              {taskCounts.completed ?? 0}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs font-mono uppercase tracking-wider text-neutral-400">
              In Progress
            </div>
            <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-neutral-950">
              {taskCounts.inProgress ?? 0}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs font-mono uppercase tracking-wider text-neutral-400">
              Pending
            </div>
            <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-neutral-950">
              {taskCounts.pending ?? 0}
            </div>
          </div>
        </div>
      </div>

      {/* 7-Day Productivity Chart */}
      <div className="bg-white border border-neutral-200 rounded-md p-4">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-mono uppercase tracking-wider text-neutral-500">
            Last 7 Days
          </span>
          <span className="text-[11px] font-mono text-neutral-400">
            hrs / day
          </span>
        </div>

        <div className="h-28 flex items-end justify-between gap-2">
          {last7Days.map((day) => {
            const pct = Math.round((day.totalDuration / maxDailyDuration) * 100);
            const barHeight = day.totalDuration > 0 ? Math.max(8, pct) : 2;
            const shortLabel = day.date.slice(5); // MM-DD
            const hours = (day.totalDuration / 3600).toFixed(1);

            return (
              <div
                key={day.date}
                title={`${day.date}: ${formatDuration(day.totalDuration)}`}
                className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
              >
                <span className="text-[10px] font-mono tabular-nums text-neutral-400">
                  {day.totalDuration > 0 ? hours : ''}
                </span>
                <div className="w-full flex items-end justify-center h-16">
                  <div
                    style={{ height: `${barHeight}%` }}
                    className={`w-full rounded-t-sm transition-all ${
                      day.totalDuration > 0 ? 'bg-neutral-950' : 'bg-neutral-200'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-mono tabular-nums text-neutral-500">
                  {shortLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tasks Worked On Today */}
      <div className="bg-white border border-neutral-200 rounded-md p-4">
        <div className="text-xs font-mono uppercase tracking-wider text-neutral-500 mb-3">
          Worked On Today
        </div>

        {tasksWorkedToday.length === 0 ? (
          <p className="text-xs text-neutral-400">No time logged yet today.</p>
        ) : (
          <ul className="space-y-2.5">
            {tasksWorkedToday.map((item) => (
              <li
                key={item.taskId}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-neutral-800 truncate">{item.title}</span>
                <span className="font-mono tabular-nums text-neutral-500 shrink-0">
                  {formatDuration(item.durationToday)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}