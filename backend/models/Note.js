const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters'],
  },
  content: {
    type: String,
    default: '',
  },
  contentText: {
    // Plain text version of content for search/embedding
    type: String,
    default: '',
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true,
  }],
  isPinned: {
    type: Boolean,
    default: false,
  },
  color: {
    type: String,
    default: 'default',
    enum: ['default', 'red', 'yellow', 'green', 'blue', 'purple', 'pink'],
  },
  embeddingId: {
    // ID in ChromaDB
    type: String,
    default: null,
  },
}, { timestamps: true });

noteSchema.index({ user: 1, updatedAt: -1 });
noteSchema.index({ user: 1, tags: 1 });

module.exports = mongoose.model('Note', noteSchema);
