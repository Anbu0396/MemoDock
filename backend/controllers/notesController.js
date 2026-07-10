const Note = require('../models/Note');
const { indexNote, deleteNoteIndex } = require('../services/indexService');

// Strip HTML tags for plain text
const stripHtml = (html) =>
  html ? html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : '';

// GET /api/notes
const getNotes = async (req, res) => {
  const { tag, search, page = 1, limit = 20 } = req.query;
  const query = { user: req.user._id };

  if (tag) query.tags = tag;
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { contentText: { $regex: search, $options: 'i' } },
      { tags: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [notes, total] = await Promise.all([
    Note.find(query)
      .sort({ isPinned: -1, updatedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit)),
    Note.countDocuments(query),
  ]);

  res.json({ notes, total, page: parseInt(page), pages: Math.ceil(total / parseInt(limit)) });
};

// GET /api/notes/:id
const getNote = async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, user: req.user._id });
  if (!note) return res.status(404).json({ error: 'Note not found' });
  res.json({ note });
};

// POST /api/notes
const createNote = async (req, res) => {
  const { title, content = '', tags = [], color = 'default' } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });

  const contentText = stripHtml(content);
  const note = await Note.create({
    user: req.user._id,
    title, content, contentText, tags, color,
  });

  // Index in background using LangChain indexService
  setImmediate(async () => {
    const embeddingId = await indexNote(note);
    if (embeddingId) {
      await Note.findByIdAndUpdate(note._id, { embeddingId });
    }
  });

  res.status(201).json({ note });
};

// PUT /api/notes/:id
const updateNote = async (req, res) => {
  const { title, content, tags, color, isPinned } = req.body;
  const note = await Note.findOne({ _id: req.params.id, user: req.user._id });
  if (!note) return res.status(404).json({ error: 'Note not found' });

  if (title !== undefined) note.title = title;
  if (content !== undefined) {
    note.content = content;
    note.contentText = stripHtml(content);
  }
  if (tags !== undefined) note.tags = tags;
  if (color !== undefined) note.color = color;
  if (isPinned !== undefined) note.isPinned = isPinned;

  await note.save();

  // Re-index in background
  setImmediate(async () => {
    const embeddingId = await indexNote(note);
    if (embeddingId && !note.embeddingId) {
      await Note.findByIdAndUpdate(note._id, { embeddingId });
    }
  });

  res.json({ note });
};

// DELETE /api/notes/:id
const deleteNote = async (req, res) => {
  const note = await Note.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!note) return res.status(404).json({ error: 'Note not found' });

  // Remove from ChromaDB index
  if (note.embeddingId) {
    setImmediate(() => deleteNoteIndex(note.embeddingId));
  }

  res.json({ message: 'Note deleted' });
};

// GET /api/notes/tags
const getTags = async (req, res) => {
  const tags = await Note.distinct('tags', { user: req.user._id });
  res.json({ tags });
};

// Exported for use by indexService reindex
const embedNote = async (note) => {
  const { indexNote } = require('../services/indexService');
  return indexNote(note);
};

module.exports = { getNotes, getNote, createNote, updateNote, deleteNote, getTags, embedNote };
