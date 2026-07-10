const mongoose = require('mongoose');

const reminderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: [true, 'Reminder title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters'],
  },
  reminderAt: {
    // Combined date + time
    type: Date,
    required: [true, 'Reminder date and time is required'],
  },
  isTriggered: {
    type: Boolean,
    default: false,
  },
  relatedTodo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Todo',
    default: null,
  },
  relatedNote: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Note',
    default: null,
  },
}, { timestamps: true });

reminderSchema.index({ user: 1, reminderAt: 1 });
reminderSchema.index({ user: 1, isTriggered: 1 });

module.exports = mongoose.model('Reminder', reminderSchema);
