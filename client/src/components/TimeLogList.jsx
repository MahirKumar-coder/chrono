import { useState } from 'react';
import { timersApi } from '../../lib/api';
import { formatDuration } from '../hooks/useTaskTimer';
import { useToast } from '../context/ToastContext';

const toLocalDateTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};

const formatDateTime = (value) =>
  new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));

export function TimeLogList({ timeLogs, isLoading, timer, onLogUpdated, onLogDeleted }) {
  const toast = useToast();
  const [editingId, setEditingId] = useState(null);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [busyId, setBusyId] = useState(null);

  const beginEditing = (log) => {
    setEditingId(log._id);
    setStartTime(toLocalDateTime(log.startTime));
    setEndTime(toLocalDateTime(log.endTime));
  };

  const saveLog = async (event, logId) => {
    event.preventDefault();
    if (!startTime || !endTime || busyId) return;

    setBusyId(logId);
    try {
      const { timeLog } = await timersApi.updateLog(logId, {
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
      });
      onLogUpdated(timeLog);
      setEditingId(null);
      toast.success('Time log updated.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const deleteLog = async (log) => {
    if (
      busyId ||
      !window.confirm(`Delete the time log for "${log.task?.title || 'this task'}"?`)
    ) {
      return;
    }

    setBusyId(log._id);
    try {
      await timersApi.removeLog(log._id);
      onLogDeleted(log._id);
      toast.success('Time log deleted.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="bg-white border border-neutral-200 rounded-md overflow-hidden">
      <div className="px-4 py-3 border-b border-neutral-200">
        <h2 className="text-xs font-mono uppercase tracking-wider text-neutral-500">
          Time Logs ({timeLogs.length})
        </h2>
      </div>

      {isLoading ? (
        <p className="p-5 text-xs text-neutral-400">Loading time logs...</p>
      ) : timeLogs.length === 0 ? (
        <p className="p-5 text-xs text-neutral-400">No time logs yet.</p>
      ) : (
        <ul className="divide-y divide-neutral-200">
          {timeLogs.map((log) => {
            const isActive = log.endTime === null;
            const isEditing = editingId === log._id;
            const isCurrentTimer = timer.activeTimer?._id === log._id;
            const duration = isActive && isCurrentTimer
              ? timer.elapsedSeconds
              : log.duration || 0;

            return (
              <li key={log._id} className="px-4 py-3">
                {isEditing ? (
                  <form
                    onSubmit={(event) => saveLog(event, log._id)}
                    className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                  >
                    <label className="text-xs text-neutral-600">
                      Start
                      <input
                        type="datetime-local"
                        required
                        value={startTime}
                        onChange={(event) => setStartTime(event.target.value)}
                        className="mt-1 w-full rounded border border-neutral-300 px-2 py-1.5 text-xs"
                      />
                    </label>
                    <label className="text-xs text-neutral-600">
                      End
                      <input
                        type="datetime-local"
                        required
                        value={endTime}
                        onChange={(event) => setEndTime(event.target.value)}
                        className="mt-1 w-full rounded border border-neutral-300 px-2 py-1.5 text-xs"
                      />
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={busyId === log._id}
                        className="rounded bg-neutral-950 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded border border-neutral-300 px-3 py-1.5 text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-neutral-900">
                        {log.task?.title || 'Task unavailable'}
                      </p>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        {formatDateTime(log.startTime)}
                        {log.endTime ? ` – ${formatDateTime(log.endTime)}` : ' – Running'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs tabular-nums text-neutral-700">
                        {formatDuration(duration)}
                      </span>
                      {!isActive && (
                        <>
                          <button
                            type="button"
                            onClick={() => beginEditing(log)}
                            className="text-xs font-medium text-neutral-700 hover:text-neutral-950"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteLog(log)}
                            disabled={busyId === log._id}
                            className="text-xs font-medium text-red-600 hover:text-red-800 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
