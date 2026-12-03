const express = require('express');
const mongoose = require('mongoose');
const authMiddleware = require('../middlewares/auth.middleware');
const Task = require('../models/Task.model');
const TimeLog = require('../models/TimeLog.model');
const taskController = require('../controllers/task.controller')

const router = express.Router();
const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 2000;

// Protect all routes in this router
router.use(authMiddleware);

const validateObjectId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid resource ID.' });
  }
  return next();
};

// List only the authenticated user's tasks
router.get('/', async (req, res, next) => {
  try {
    if (
      req.query.status &&
      !['Pending', 'In Progress', 'Completed'].includes(req.query.status)
    ) {
      return res.status(400).json({ error: 'Invalid task status filter.' });
    }

    const filter = { user: req.user.id };
    if (['Pending', 'In Progress', 'Completed'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const tasks = await Task.find(filter).sort({ createdAt: -1 });
    return res.json({ tasks });
  } catch (err) {
    return next(err);
  }
});

// Create a task owned strictly by req.user.id
router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description =
      typeof body.description === 'string' ? body.description.trim() : '';

    if (
      !title ||
      title.length > MAX_TITLE_LENGTH ||
      description.length > MAX_DESCRIPTION_LENGTH
    ) {
      return res.status(400).json({
        error: `A task title is required (max ${MAX_TITLE_LENGTH} characters); descriptions may be up to ${MAX_DESCRIPTION_LENGTH} characters.`,
      });
    }

    const task = await Task.create({
      user: req.user.id,
      title,
      description,
    });

    return res.status(201).json({ task });
  } catch (err) {
    return next(err);
  }
});

router.post('/enhance', taskController.enhanceTask);

// Update a task only if it belongs to req.user.id
router.patch('/:id', validateObjectId, async (req, res, next) => {
  try {
    const body = req.body || {};
    const allowedFields = ['title', 'description', 'status'];
    if (Object.keys(body).some((field) => !allowedFields.includes(field))) {
      return res.status(400).json({ error: 'Unsupported task field.' });
    }

    const updates = {};
    if (Object.prototype.hasOwnProperty.call(body, 'title')) {
      if (
        typeof body.title !== 'string' ||
        !body.title.trim() ||
        body.title.trim().length > MAX_TITLE_LENGTH
      ) {
        return res.status(400).json({
          error: `Task title must be between 1 and ${MAX_TITLE_LENGTH} characters.`,
        });
      }
      updates.title = body.title.trim();
    }
    if (Object.prototype.hasOwnProperty.call(body, 'description')) {
      if (
        typeof body.description !== 'string' ||
        body.description.trim().length > MAX_DESCRIPTION_LENGTH
      ) {
        return res.status(400).json({
          error: `Task descriptions may be up to ${MAX_DESCRIPTION_LENGTH} characters.`,
        });
      }
      updates.description = body.description.trim();
    }
    if (Object.prototype.hasOwnProperty.call(body, 'status')) {
      if (!['Pending', 'In Progress', 'Completed'].includes(body.status)) {
        return res.status(400).json({ error: 'Invalid task status.' });
      }
      updates.status = body.status;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid fields provided for update.' });
    }

    if (
      updates.status === 'Completed' &&
      (await TimeLog.exists({
        task: req.params.id,
        user: req.user.id,
        endTime: null,
      }))
    ) {
      return res.status(409).json({
        error: 'Stop this task timer before completing the task.',
      });
    }

    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!task) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    return res.json({ task });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', validateObjectId, async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let taskFound = false;
    let activeTimer = false;

    await session.withTransaction(async () => {
      const task = await Task.findOne({
        _id: req.params.id,
        user: req.user.id,
      }).session(session);

      if (!task) return;
      taskFound = true;

      activeTimer = Boolean(
        await TimeLog.exists({
          task: task._id,
          user: req.user.id,
          endTime: null,
        }).session(session)
      );
      if (activeTimer) return;

      await TimeLog.deleteMany(
        { task: task._id, user: req.user.id },
        { session }
      );
      await Task.deleteOne({ _id: task._id, user: req.user.id }, { session });
    });

    if (!taskFound) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    if (activeTimer) {
      return res.status(409).json({
        error: 'Stop this task timer before deleting the task.',
      });
    }

    return res.status(204).end();
  } catch (err) {
    return next(err);
  } finally {
    await session.endSession();
  }
});

// Fetch time logs for a specific task owned by req.user.id
router.get('/:id/timelogs', validateObjectId, async (req, res, next) => {
  try {
    const task = await Task.exists({ _id: req.params.id, user: req.user.id });
    if (!task) {
      return res.status(404).json({ error: 'Task not found.' });
    }

    const logs = await TimeLog.find({
      task: req.params.id,
      user: req.user.id,
    }).sort({ startTime: -1 });

    return res.json({ timeLogs: logs });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;