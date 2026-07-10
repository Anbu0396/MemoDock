const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant'],
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  sources: [{
    type: {
      type: String,
      enum: ['note', 'file'],
    },
    id: mongoose.Schema.Types.ObjectId,
    title: String,
    excerpt: String,
    page: Number,
  }],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const chatSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  scope: {
    // 'global' or note ID for note-specific chat
    type: String,
    default: 'global',
  },
  title: {
    type: String,
    default: 'New conversation',
  },
  messages: [messageSchema],
}, { timestamps: true });

chatSchema.index({ user: 1, scope: 1, updatedAt: -1 });

module.exports = mongoose.model('Chat', chatSchema);
