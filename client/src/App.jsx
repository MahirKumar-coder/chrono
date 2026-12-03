import { useState, useEffect, useCallback } from 'react';
import { ToastProvider, useToast } from './context/ToastContext';
import {
  authApi,
  tasksApi,
  summaryApi,
  timersApi,
  setUnauthorizedHandler,
} from '../lib/api';
import { useTaskTimer } from './hooks/useTaskTimer';
import { AuthForm } from './components/AuthForm';
import { TaskCreator } from './components/TaskCreator';
import { TaskList } from './components/TaskList';
import { TimeLogList } from './components/TimeLogList';
import { DailySummary } from './components/DailySummary';

function Workspace() {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [timeLogs, setTimeLogs] = useState([]);
  const [timeLogsLoading, setTimeLogsLoading] = useState(false);
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const refreshSummary = useCallback(async () => {
    setSummaryLoading(true);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    try {
      const data = await summaryApi.getDaily(tz);
      setSummary(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSummaryLoading(false);
    }
  }, [toast]);

  const refreshTasks = useCallback(async () => {
    setTasksLoading(true);
    try {
      const data = await tasksApi.list();
      setTasks(data.tasks || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTasksLoading(false);
    }
  }, [toast]);

  const refreshTimeLogs = useCallback(async () => {
    setTimeLogsLoading(true);
    try {
      const data = await timersApi.list();
      setTimeLogs(data.timeLogs || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTimeLogsLoading(false);
    }
  }, [toast]);

  const timer = useTaskTimer({
    enabled: Boolean(user),
    onTimerStopped: async () => {
      await Promise.all([refreshTasks(), refreshSummary(), refreshTimeLogs()]);
      toast.success('Time log saved.');
    },
  });

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setTasks([]);
      setTimeLogs([]);
      setSummary(null);
      toast.error('Session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [toast]);

  useEffect(() => {
    authApi
      .me()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (user) {
      refreshTasks();
      refreshSummary();
      refreshTimeLogs();
    }
  }, [user, refreshTasks, refreshSummary, refreshTimeLogs]);

  const handleLogout = async () => {
    try {
      await authApi.logout();
      setUser(null);
      setTasks([]);
      setTimeLogs([]);
      setSummary(null);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center text-xs font-mono text-neutral-400">
        Loading workspace...
      </div>
    );
  }

  if (!user) {
    return <AuthForm onAuthSuccess={setUser} />;
  }

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-950">
      <header className="bg-white border-b border-neutral-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold tracking-tight">Chrono</span>
            {timer.isRunning && (
              <span className="hidden sm:inline-flex items-center gap-2 px-2.5 py-0.5 text-xs font-mono tabular-nums bg-neutral-950 text-white rounded">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {timer.formattedTime}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="text-neutral-500">{user.name}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="text-neutral-700 hover:text-neutral-950 font-medium"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 space-y-4">
          <TaskCreator
            onTaskCreated={(newTask) => {
              setTasks((prev) => [newTask, ...prev]);
              refreshSummary();
            }}
          />
          <TaskList
            tasks={tasks}
            isLoading={tasksLoading}
            timer={timer}
            onTimerStarted={refreshTimeLogs}
            onTaskUpdated={(updated) => {
              setTasks((prev) =>
                prev.map((t) => (t._id === updated._id ? updated : t))
              );
              refreshSummary();
            }}
            onTaskDeleted={(taskId) => {
              setTasks((prev) => prev.filter((task) => task._id !== taskId));
              refreshSummary();
              refreshTimeLogs();
            }}
          />
          <TimeLogList
            timeLogs={timeLogs}
            isLoading={timeLogsLoading}
            timer={timer}
            onLogUpdated={(updated) => {
              setTimeLogs((prev) =>
                prev.map((log) => (log._id === updated._id ? updated : log))
              );
              refreshTasks();
              refreshSummary();
            }}
            onLogDeleted={(logId) => {
              setTimeLogs((prev) => prev.filter((log) => log._id !== logId));
              refreshTasks();
              refreshSummary();
            }}
          />
        </section>

        <DailySummary summary={summary} isLoading={summaryLoading} />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Workspace />
    </ToastProvider>
  );
}