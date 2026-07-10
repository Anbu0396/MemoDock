const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  note: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Note',
    required: true,
    index: true,
  },
  originalName: {
    type: String,
    required: true,
  },
  storageName: {
    // UUID-based filename on disk
    type: String,
    required: true,
  },
  mimeType: {
    type: String,
    required: true,
  },
  fileType: {
    type: String,
    enum: ['pdf', 'docx', 'pptx', 'txt'],
    required: true,
  },
  size: {
    type: Number,
    required: true,
  },
  storagePath: {
    type: String,
    required: true,
  },
  parsedContent: {
    // Extracted text for embedding
    type: String,
    default: '',
  },
  chunkIds: {
    // IDs of chunks stored in ChromaDB
    type: [String],
    default: [],
  },
  isProcessed: {
    // Has been parsed and embedded
    type: Boolean,
    default: false,
  },
  processingError: {
    type: String,
    default: null,
  },
}, { timestamps: true });

module.exports = mongoose.model('File', fileSchema);
