const mongoose = require('mongoose');
const Task = require('../models/Task.model');
const TimeLog = require('../models/TimeLog.model');

// @desc    Fetch currently active timer
// @route   GET /api/timers/active
exports.getActiveTimer = async (req, res, next) => {
  try {
    const activeLog = await TimeLog.findOne({
      user: req.user.id,
      endTime: null,
    }).populate('task', 'title status');

    res.status(200).json({
      activeTimer: activeLog,
      serverTime: new Date(), // Helps client adjust for clock skew
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Start a timer for a specific task
// @route   POST /api/timers/start
exports.startTimer = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const taskId = req.body?.taskId;

    if (!mongoose.isValidObjectId(taskId)) {
      return res.status(400).json({ error: 'A valid task ID is required.' });
    }

    let taskNotFound = false;
    let taskCompleted = false;
    let activeLog = null;

    await session.withTransaction(async () => {
      const task = await Task.findOne({
        _id: taskId,
        user: req.user.id,
      }).session(session);

      if (!task) {
        taskNotFound = true;
        return;
      }
      if (task.status === 'Completed') {
        taskCompleted = true;
        return;
      }

      [activeLog] = await TimeLog.create(
        [
          {
            user: req.user.id,
            task: task._id,
            startTime: new Date(),
            endTime: null,
          },
        ],
        { session }
      );

      if (task.status === 'Pending') {
        task.status = 'In Progress';
      }
      task.updatedAt = new Date();
      await task.save({ session });
    });

    if (taskNotFound) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    if (taskCompleted) {
      return res.status(409).json({
        error: 'Reopen this task before starting its timer.',
      });
    }

    const populatedLog = await activeLog.populate('task', 'title status');
    return res.status(201).json({ activeTimer: populatedLog });
  } catch (err) {
    if (err.code === 11000) {
      const existing = await TimeLog.findOne({
        user: req.user.id,
        endTime: null,
      }).populate('task', 'title');

      return res.status(409).json({
        error: 'A timer is already running.',
        activeTimer: existing,
      });
    }
    return next(err);
  } finally {
    await session.endSession();
  }
};

// @desc    Stop the currently active timer
// @route   POST /api/timers/stop
exports.stopTimer = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let stoppedLog;

    await session.withTransaction(async () => {
      const activeLog = await TimeLog.findOne({
        user: req.user.id,
        endTime: null,
      }).session(session);

      if (!activeLog) {
        return;
      }

      const endTime = new Date();
      const duration = Math.max(
        0,
        Math.round((endTime.getTime() - activeLog.startTime.getTime()) / 1000)
      );

      activeLog.endTime = endTime;
      activeLog.duration = duration;
      await activeLog.save({ session });

      const taskUpdate = await Task.updateOne(
        { _id: activeLog.task, user: req.user.id },
        { $inc: { totalDuration: duration } },
        { session }
      );
      if (taskUpdate.matchedCount !== 1) {
        const error = new Error('The task for this active timer no longer exists.');
        error.status = 409;
        throw error;
      }

      stoppedLog = activeLog;
    });

    if (!stoppedLog) {
      return res.status(404).json({ error: 'No active timer found' });
    }

    res.status(200).json({ timeLog: stoppedLog });
  } catch (err) {
    next(err);
  } finally {
    session.endSession();
  }
};

// @desc    Get all time logs for the logged-in user
// @route   GET /api/timers
exports.getAllLogs = async (req, res, next) => {
  try {
    const logs = await TimeLog.find({
      user: req.user.id,
    })
      .populate('task', 'title status')
      .sort({ startTime: -1 });

    res.status(200).json({ count: logs.length, timeLogs: logs });
  } catch (err) {
    return next(err);
  }
};

exports.updateLog = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const body = req.body || {};
    const allowedFields = ['startTime', 'endTime'];
    if (
      !Object.keys(body).length ||
      Object.keys(body).some((field) => !allowedFields.includes(field))
    ) {
      return res.status(400).json({
        error: 'Provide a startTime and/or endTime to update.',
      });
    }

    let updatedLog = null;
    let logFound = false;
    let activeLog = false;
    let invalidRange = false;

    await session.withTransaction(async () => {
      const log = await TimeLog.findOne({
        _id: req.params.id,
        user: req.user.id,
      }).session(session);

      if (!log) return;
      logFound = true;
      if (log.endTime === null) {
        activeLog = true;
        return;
      }

      const startTime = Object.prototype.hasOwnProperty.call(body, 'startTime')
        ? new Date(body.startTime)
        : log.startTime;
      const endTime = Object.prototype.hasOwnProperty.call(body, 'endTime')
        ? new Date(body.endTime)
        : log.endTime;

      if (
        (Object.prototype.hasOwnProperty.call(body, 'startTime') &&
          (typeof body.startTime !== 'string' || !body.startTime.trim())) ||
        (Object.prototype.hasOwnProperty.call(body, 'endTime') &&
          (typeof body.endTime !== 'string' || !body.endTime.trim())) ||
        Number.isNaN(startTime.getTime()) ||
        Number.isNaN(endTime.getTime()) ||
        endTime < startTime
      ) {
        invalidRange = true;
        return;
      }

      const duration = Math.round((endTime.getTime() - startTime.getTime()) / 1000);
      const durationDelta = duration - (log.duration || 0);

      const taskExists = await Task.exists({
        _id: log.task,
        user: req.user.id,
      }).session(session);
      if (!taskExists) {
        const error = new Error('The task for this time log no longer exists.');
        error.status = 409;
        throw error;
      }

      log.startTime = startTime;
      log.endTime = endTime;
      log.duration = duration;
      await log.save({ session });

      if (durationDelta !== 0) {
        const taskUpdate = await Task.updateOne(
          {
            _id: log.task,
            user: req.user.id,
            totalDuration: { $gte: Math.max(0, -durationDelta) },
          },
          { $inc: { totalDuration: durationDelta } },
          { session }
        );
        if (taskUpdate.matchedCount !== 1) {
          const error = new Error('Task time total is inconsistent with this time log.');
          error.status = 409;
          throw error;
        }
      }

      updatedLog = log;
    });

    if (!logFound) {
      return res.status(404).json({ error: 'Time log not found.' });
    }
    if (activeLog) {
      return res
        .status(409)
        .json({ error: 'Stop the active timer before editing its log.' });
    }
    if (invalidRange) {
      return res.status(400).json({
        error: 'Time log endTime must be the same as or later than startTime.',
      });
    }

    await updatedLog.populate('task', 'title status');
    return res.status(200).json({ timeLog: updatedLog });
  } catch (err) {
    return next(err);
  } finally {
    await session.endSession();
  }
};

exports.deleteLog = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let logFound = false;
    let activeLog = false;

    await session.withTransaction(async () => {
      const log = await TimeLog.findOne({
        _id: req.params.id,
        user: req.user.id,
      }).session(session);

      if (!log) return;
      logFound = true;
      if (log.endTime === null) {
        activeLog = true;
        return;
      }

      const taskExists = await Task.exists({
        _id: log.task,
        user: req.user.id,
      }).session(session);
      if (!taskExists) {
        const error = new Error('The task for this time log no longer exists.');
        error.status = 409;
        throw error;
      }

      const duration = log.duration || 0;
      const taskUpdate = await Task.updateOne(
        {
          _id: log.task,
          user: req.user.id,
          totalDuration: { $gte: duration },
        },
        { $inc: { totalDuration: -duration } },
        { session }
      );
      if (taskUpdate.matchedCount !== 1) {
        const error = new Error('Task time total is inconsistent with this time log.');
        error.status = 409;
        throw error;
      }

      await TimeLog.deleteOne({ _id: log._id, user: req.user.id }, { session });
    });

    if (!logFound) {
      return res.status(404).json({ error: 'Time log not found.' });
    }
    if (activeLog) {
      return res
        .status(409)
        .json({ error: 'Stop the active timer before deleting its log.' });
    }

    return res.status(204).end();
  } catch (err) {
    return next(err);
  } finally {
    await session.endSession();
  }
};