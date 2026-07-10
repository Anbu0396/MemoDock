const Note = require('../models/Note');
const File = require('../models/File');
const Todo = require('../models/Todo');
const { generateEmbedding } = require('../config/gemini');
const { getOrCreateCollection } = require('../config/chroma');

// GET /api/search?q=query&type=all|notes|files|todos
const search = async (req, res) => {
  const { q, type = 'all', semantic = 'false' } = req.query;
  if (!q || q.trim().length === 0) return res.status(400).json({ error: 'Search query is required' });

  const userId = req.user._id;
  const results = { notes: [], files: [], todos: [] };

  if (semantic === 'true') {
    // Semantic search via ChromaDB
    try {
      const queryEmbedding = await generateEmbedding(q);

      if (type === 'all' || type === 'notes') {
        const notesCol = await getOrCreateCollection(process.env.CHROMA_COLLECTION_NOTES || 'memodock_notes');
        const nr = await notesCol.query({ queryEmbeddings: [queryEmbedding], nResults: 5, where: { userId: userId.toString() } });
        if (nr.ids[0]) {
          const noteIds = nr.metadatas[0].map(m => m.noteId);
          const notes = await Note.find({ _id: { $in: noteIds } }).select('title tags updatedAt color');
          results.notes = notes;
        }
      }

      if (type === 'all' || type === 'files') {
        const filesCol = await getOrCreateCollection(process.env.CHROMA_COLLECTION_FILES || 'memodock_files');
        const fr = await filesCol.query({ queryEmbeddings: [queryEmbedding], nResults: 5, where: { userId: userId.toString() } });
        if (fr.ids[0]) {
          const fileIds = [...new Set(fr.metadatas[0].map(m => m.fileId))];
          const files = await File.find({ _id: { $in: fileIds } }).select('originalName fileType size note').populate('note', 'title');
          results.files = files;
        }
      }
    } catch (e) {
      console.error('Semantic search error:', e.message);
    }
  } else {
    // Keyword search
    const regex = { $regex: q, $options: 'i' };

    if (type === 'all' || type === 'notes') {
      results.notes = await Note.find({
        user: userId,
        $or: [{ title: regex }, { contentText: regex }, { tags: regex }],
      }).select('title tags updatedAt color').limit(10);
    }

    if (type === 'all' || type === 'files') {
      results.files = await File.find({ user: userId, originalName: regex })
        .select('originalName fileType size note').populate('note', 'title').limit(10);
    }

    if (type === 'all' || type === 'todos') {
      results.todos = await Todo.find({
        user: userId,
        $or: [{ title: regex }, { description: regex }],
      }).select('title status priority dueDate').limit(10);
    }
  }

  res.json({ results, query: q });
};

module.exports = { search };
