import { useState } from 'react';
import { tasksApi } from '../../lib/api';
import { formatDuration } from '../hooks/useTaskTimer';
import { useToast } from '../context/ToastContext';

const STATUSES = ['All', 'Pending', 'In Progress', 'Completed'];

const STATUS_STYLES = {
  Pending: 'bg-neutral-100 text-neutral-600 border-neutral-200',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function TaskList({
  tasks,
  isLoading,
  timer,
  onTaskUpdated,
  onTaskDeleted,
  onTimerStarted,
}) {
  const toast = useToast();
  const [filter, setFilter] = useState('All');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [busyId, setBusyId] = useState(null);

  const filteredTasks =
    filter === 'All' ? tasks : tasks.filter((task) => task.status === filter);

  const handleStatusChange = async (taskId, status) => {
    setBusyId(taskId);
    try {
      const { task } = await tasksApi.update(taskId, { status });
      onTaskUpdated(task);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const saveTask = async (event, taskId) => {
    event.preventDefault();
    if (!editTitle.trim() || busyId) return;

    setBusyId(taskId);
    try {
      const { task } = await tasksApi.update(taskId, {
        title: editTitle.trim(),
        description: editDescription.trim(),
      });
      onTaskUpdated(task);
      setEditingId(null);
      toast.success('Task updated.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const deleteTask = async (task) => {
    if (
      busyId ||
      !window.confirm(`Delete "${task.title}" and its time logs?`)
    ) {
      return;
    }

    setBusyId(task._id);
    try {
      await tasksApi.remove(task._id);
      onTaskDeleted(task._id);
      toast.success('Task deleted.');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const startTimer = async (task) => {
    const activeTimer = await timer.startTimer(task._id);
    if (activeTimer?.task) onTaskUpdated(activeTimer.task);
    if (activeTimer) await onTimerStarted?.();
  };

  return (
    <section className="bg-white border border-neutral-200 rounded-md overflow-hidden">
      <div className="px-4 py-3 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-mono uppercase tracking-wider text-neutral-500">
          Tasks ({filteredTasks.length})
        </h2>
        <div className="flex items-center gap-1" aria-label="Filter tasks by status">
          {STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              aria-pressed={filter === status}
              className={`px-2.5 py-1 text-xs rounded transition-colors ${
                filter === status
                  ? 'bg-neutral-950 text-white font-medium'
                  : 'text-neutral-600 hover:bg-neutral-100'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="p-8 text-center text-sm text-neutral-400">Loading tasks...</p>
      ) : filteredTasks.length === 0 ? (
        <p className="p-8 text-center text-sm text-neutral-400">
          No tasks in this view.
        </p>
      ) : (
        <ul className="divide-y divide-neutral-200">
          {filteredTasks.map((task) => {
            const isActive = timer.isRunning && timer.activeTaskId === task._id;
            const displayedDuration = isActive
              ? formatDuration((task.totalDuration || 0) + timer.elapsedSeconds)
              : formatDuration(task.totalDuration || 0);

            return (
              <li
                key={task._id}
                className={`px-4 py-3.5 transition-colors ${
                  isActive ? 'bg-neutral-50' : 'hover:bg-neutral-50/60'
                }`}
              >
                {editingId === task._id ? (
                  <form
                    onSubmit={(event) => saveTask(event, task._id)}
                    className="space-y-2"
                  >
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={editTitle}
                      onChange={(event) => setEditTitle(event.target.value)}
                      aria-label="Task title"
                      className="w-full rounded border border-neutral-300 px-3 py-2 text-sm"
                    />
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={editDescription}
                      onChange={(event) => setEditDescription(event.target.value)}
                      aria-label="Task description"
                      className="w-full resize-y rounded border border-neutral-300 px-3 py-2 text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={busyId === task._id}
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
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {isActive && (
                          <span
                            className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0"
                            title="Timer running"
                          />
                        )}
                        <p className="truncate text-sm font-medium text-neutral-950">
                          {task.title}
                        </p>
                      </div>
                      {task.description && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-neutral-500">
                          {task.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                      <select
                        value={task.status}
                        disabled={busyId === task._id}
                        onChange={(event) =>
                          handleStatusChange(task._id, event.target.value)
                        }
                        aria-label={`Status for ${task.title}`}
                        className={`cursor-pointer rounded border px-2 py-1 text-xs font-medium focus:outline-none ${
                          STATUS_STYLES[task.status] || STATUS_STYLES.Pending
                        }`}
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                      </select>

                      <span className="w-20 text-right font-mono text-xs tabular-nums text-neutral-700">
                        {isActive ? timer.formattedTime : displayedDuration}
                      </span>

                      {isActive ? (
                        <button
                          type="button"
                          onClick={timer.stopTimer}
                          disabled={timer.isMutating}
                          className="w-16 rounded bg-red-600 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-40"
                        >
                          Stop
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startTimer(task)}
                          disabled={timer.isRunning || timer.isMutating || task.status === 'Completed'}
                          className="w-16 rounded border border-neutral-300 bg-white py-1 text-xs font-medium text-neutral-950 hover:bg-neutral-100 disabled:opacity-35"
                        >
                          Start
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(task._id);
                          setEditTitle(task.title);
                          setEditDescription(task.description || '');
                        }}
                        className="px-1 text-xs font-medium text-neutral-700 hover:text-neutral-950"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTask(task)}
                        disabled={isActive || busyId === task._id}
                        title={isActive ? 'Stop the timer before deleting this task' : undefined}
                        className="px-1 text-xs font-medium text-red-600 hover:text-red-800 disabled:opacity-40"
                      >
                        Delete
                      </button>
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
