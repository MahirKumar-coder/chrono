import { useState, useEffect, useCallback, useRef } from 'react';
import { timersApi } from '../../lib/api';
import { useToast } from '../context/ToastContext';

export const formatDuration = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
};

const computeElapsed = (startTime, offsetMs) => {
  if (!startTime) return 0;
  return Math.max(
    0,
    Math.floor((Date.now() + offsetMs - new Date(startTime).getTime()) / 1000)
  );
};

export function useTaskTimer({ enabled = true, onTimerStopped } = {}) {
  const toast = useToast();
  const [activeTimer, setActiveTimer] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const clockOffsetRef = useRef(0);

  const syncActiveTimer = useCallback(
    async (signal) => {
      if (!enabled) return;
      setIsLoading(true);
      try {
        const data = await timersApi.getActive(signal);
        if (data.serverTime) {
          clockOffsetRef.current = new Date(data.serverTime).getTime() - Date.now();
        }
        const timer = data.activeTimer || null;
        setActiveTimer(timer);
        setElapsedSeconds(
          timer ? computeElapsed(timer.startTime, clockOffsetRef.current) : 0
        );
      } catch (err) {
        if (err.name !== 'CanceledError' && err.name !== 'AbortError') {
          toast.error(err.message);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [enabled, toast]
  );

  useEffect(() => {
    if (!enabled) {
      setActiveTimer(null);
      setElapsedSeconds(0);
      return undefined;
    }
    const controller = new AbortController();
    syncActiveTimer(controller.signal);
    return () => controller.abort();
  }, [enabled, syncActiveTimer]);

  useEffect(() => {
    if (!activeTimer?.startTime) {
      setElapsedSeconds(0);
      return undefined;
    }
    const tick = () =>
      setElapsedSeconds(
        computeElapsed(activeTimer.startTime, clockOffsetRef.current)
      );
    tick();
    const id = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [activeTimer?.startTime]);

  const startTimer = useCallback(
    async (taskId) => {
      if (!taskId || isMutating) return null;
      setIsMutating(true);
      try {
        const data = await timersApi.start(taskId);
        setActiveTimer(data.activeTimer);
        setElapsedSeconds(
          computeElapsed(data.activeTimer.startTime, clockOffsetRef.current)
        );
        return data.activeTimer;
      } catch (err) {
        if (err.status === 409 && err.data?.activeTimer) {
          setActiveTimer(err.data.activeTimer);
        }
        toast.error(err.message);
        return null;
      } finally {
        setIsMutating(false);
      }
    },
    [isMutating, toast]
  );

  const stopTimer = useCallback(async () => {
    if (!activeTimer || isMutating) return null;
    setIsMutating(true);
    try {
      const data = await timersApi.stop();
      setActiveTimer(null);
      setElapsedSeconds(0);
      if (typeof onTimerStopped === 'function') {
        await onTimerStopped(data.timeLog);
      }
      return data.timeLog;
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setIsMutating(false);
    }
  }, [activeTimer, isMutating, onTimerStopped, toast]);

  return {
    activeTimer,
    activeTaskId: activeTimer?.task?._id || activeTimer?.task || null,
    isRunning: Boolean(activeTimer),
    elapsedSeconds,
    formattedTime: formatDuration(elapsedSeconds),
    isLoading,
    isMutating,
    startTimer,
    stopTimer,
    refreshTimer: syncActiveTimer,
  };
}