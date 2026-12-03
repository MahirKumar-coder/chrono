const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ['Pending', 'In Progress', 'Completed'],
      default: 'Pending',
    },
    // Cached sum of completed TimeLog durations (in seconds) for fast list queries
    totalDuration: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

taskSchema.index({ user: 1, status: 1 });

module.exports = mongoose.model('Task', taskSchema);