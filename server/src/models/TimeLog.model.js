const mongoose = require('mongoose');

const timeLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
    },
    startTime: {
      type: Date,
      required: true,
      default: Date.now,
    },
    endTime: {
      type: Date,
      default: null,
    },
    // Stored in seconds once the timer stops
    duration: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

// Enforces at most ONE active timer (endTime === null) per user at the database level
timeLogSchema.index(
  { user: 1 },
  {
    unique: true,
    partialFilterExpression: { endTime: null },
  }
);

timeLogSchema.index({ user: 1, startTime: -1 });

module.exports = mongoose.model('TimeLog', timeLogSchema);