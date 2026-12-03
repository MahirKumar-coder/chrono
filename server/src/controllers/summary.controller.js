const mongoose = require('mongoose');
const Task = require('../models/Task.model');
const TimeLog = require('../models/TimeLog.model');

// Validate IANA timezone; fall back to UTC if invalid
const resolveTimezone = (tz) => {
  if (typeof tz !== 'string' || !tz.trim()) return 'UTC';
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
    return tz.trim();
  } catch {
    return 'UTC';
  }
};

// Format a Date as YYYY-MM-DD in the given IANA timezone
const toDateKey = (date, timeZone) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

// Build the ordered list of the last 7 local calendar date keys (oldest -> today)
const getLast7DateKeys = (timeZone) => {
  const keys = [];
  const now = Date.now();
  for (let i = 6; i >= 0; i--) {
    keys.push(toDateKey(new Date(now - i * 24 * 60 * 60 * 1000), timeZone));
  }
  return keys;
};

exports.getDailySummary = async (req, res, next) => {
  try {
    const userObjectId = new mongoose.Types.ObjectId(req.user.id);
    const timeZone = resolveTimezone(req.query.tz);
    const last7DateKeys = getLast7DateKeys(timeZone);
    const todayKey = last7DateKeys[last7DateKeys.length - 1];

    // 8-day buffer ensures all timezone offsets are covered before exact dateKey filtering
    const queryStart = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);

    const [timeLogAgg, taskStatusAgg] = await Promise.all([
      TimeLog.aggregate([
        {
          $match: {
            user: userObjectId,
            startTime: { $gte: queryStart },
          },
        },
        {
          $addFields: {
            dateKey: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$startTime',
                timezone: timeZone,
              },
            },
            effectiveDuration: {
              $cond: [
                { $eq: ['$endTime', null] },
                {
                  $floor: {
                    $max: [0, { $divide: [{ $subtract: ['$$NOW', '$startTime'] }, 1000] }],
                  },
                },
                '$duration',
              ],
            },
          },
        },
        {
          $match: {
            dateKey: { $in: last7DateKeys },
          },
        },
        {
          $facet: {
            todayTotals: [
              { $match: { dateKey: todayKey } },
              {
                $group: {
                  _id: null,
                  totalDurationToday: { $sum: '$effectiveDuration' },
                  sessionsToday: { $sum: 1 },
                },
              },
            ],
            tasksWorkedToday: [
              { $match: { dateKey: todayKey } },
              {
                $group: {
                  _id: '$task',
                  durationToday: { $sum: '$effectiveDuration' },
                  sessionsToday: { $sum: 1 },
                },
              },
              {
                $lookup: {
                  from: 'tasks',
                  localField: '_id',
                  foreignField: '_id',
                  as: 'task',
                },
              },
              { $unwind: '$task' },
              {
                $project: {
                  _id: 0,
                  taskId: '$_id',
                  title: '$task.title',
                  status: '$task.status',
                  durationToday: 1,
                  sessionsToday: 1,
                },
              },
              { $sort: { durationToday: -1 } },
            ],
            dailyBreakdown: [
              {
                $group: {
                  _id: '$dateKey',
                  totalDuration: { $sum: '$effectiveDuration' },
                },
              },
            ],
          },
        },
      ]),

      Task.aggregate([
        { $match: { user: userObjectId } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const logResult = timeLogAgg[0] || {};
    const todayTotals = logResult.todayTotals?.[0] || {
      totalDurationToday: 0,
      sessionsToday: 0,
    };

    // Zero-fill days with no logged time so the 7-day chart has a continuous X-axis
    const durationByDay = new Map(
      (logResult.dailyBreakdown || []).map((entry) => [entry._id, entry.totalDuration])
    );
    const last7Days = last7DateKeys.map((date) => ({
      date,
      totalDuration: durationByDay.get(date) || 0,
    }));

    const statusMap = new Map(taskStatusAgg.map((item) => [item._id, item.count]));
    const completed = statusMap.get('Completed') || 0;
    const pending = statusMap.get('Pending') || 0;
    const inProgress = statusMap.get('In Progress') || 0;

    return res.status(200).json({
      date: todayKey,
      timeZone,
      totalDurationToday: todayTotals.totalDurationToday,
      sessionsToday: todayTotals.sessionsToday,
      tasksWorkedToday: logResult.tasksWorkedToday || [],
      taskCounts: {
        completed,
        pending,
        inProgress,
        active: pending + inProgress,
        total: completed + pending + inProgress,
      },
      last7Days,
    });
  } catch (err) {
    return next(err);
  }
};