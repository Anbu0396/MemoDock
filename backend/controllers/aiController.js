const { runGlobalRAG, runNoteRAG, summarizeContent } = require('../services/ragService');
const { reindexUserNotes } = require('../services/indexService');
const Chat = require('../models/Chat');
const Note = require('../models/Note');
const File = require('../models/File');

// POST /api/ai/chat/global
const globalChat = async (req, res) => {
  const { message, chatId } = req.body;
  if (!message) return res.status(400).json({ error: 'Message is required' });

  // Get or create chat session
  let chat;
  if (chatId) {
    chat = await Chat.findOne({ _id: chatId, user: req.user._id, scope: 'global' });
  }
  if (!chat) {
    chat = await Chat.create({
      user: req.user._id,
      scope: 'global',
      title: message.slice(0, 60),
    });
  }

  chat.messages.push({ role: 'user', content: message });

  // Run LangChain RAG pipeline
  const { answer, sources } = await runGlobalRAG(
    message,
    req.user._id,
    chat.messages.slice(-12, -1) // last N messages as history
  );

  chat.messages.push({ role: 'assistant', content: answer, sources });
  await chat.save();

  res.json({ reply: answer, sources, chatId: chat._id });
};

// POST /api/ai/chat/note/:noteId
const noteChat = async (req, res) => {
  const { message, chatId } = req.body;
  if (!message) return res.status(400).json({ error: 'Message is required' });

  const note = await Note.findOne({ _id: req.params.noteId, user: req.user._id });
  if (!note) return res.status(404).json({ error: 'Note not found' });

  let chat;
  if (chatId) {
    chat = await Chat.findOne({ _id: chatId, user: req.user._id, scope: req.params.noteId });
  }
  if (!chat) {
    chat = await Chat.create({
      user: req.user._id,
      scope: req.params.noteId,
      title: `${note.title} — ${message.slice(0, 40)}`,
    });
  }

  chat.messages.push({ role: 'user', content: message });

  // Note context: title + full text content
  const noteContent = `Title: ${note.title}\n\n${note.contentText || '(empty note)'}`;

  // Run LangChain RAG pipeline scoped to this note
  const { answer, sources } = await runNoteRAG(
    message,
    req.user._id,
    req.params.noteId,
    noteContent,
    chat.messages.slice(-12, -1)
  );

  // Always cite the note itself as a source
  const allSources = [
    { type: 'note', id: note._id, title: note.title, content: note.contentText?.slice(0, 200) },
    ...sources,
  ];

  chat.messages.push({ role: 'assistant', content: answer, sources: allSources });
  await chat.save();

  res.json({ reply: answer, sources: allSources, chatId: chat._id });
};

// POST /api/ai/summarize/note/:noteId
const summarizeNote = async (req, res) => {
  const { type = 'short' } = req.body;

  const note = await Note.findOne({ _id: req.params.noteId, user: req.user._id });
  if (!note) return res.status(404).json({ error: 'Note not found' });

  const files = await File.find({ note: note._id, isProcessed: true });
  const fileContent = files
    .map(f => `\n\n[${f.originalName}]:\n${f.parsedContent?.slice(0, 3000)}`)
    .join('');

  const fullContent = `Title: ${note.title}\n\n${note.contentText || ''}${fileContent}`;

  if (!note.contentText?.trim() && files.length === 0) {
    return res.status(400).json({ error: 'Note has no content to summarize' });
  }

  // Use LangChain summarization chain
  const summary = await summarizeContent(fullContent, type);
  res.json({ summary, type });
};

// POST /api/ai/summarize/file/:fileId
const summarizeFile = async (req, res) => {
  const { type = 'short' } = req.body;

  const file = await File.findOne({ _id: req.params.fileId, user: req.user._id });
  if (!file) return res.status(404).json({ error: 'File not found' });
  if (!file.isProcessed) return res.status(400).json({ error: 'File is still being processed' });

  const content = file.parsedContent?.slice(0, 8000) || '';
  if (!content.trim()) return res.status(400).json({ error: 'No content extracted from file' });

  const summary = await summarizeContent(content, type);
  res.json({ summary, type });
};

// GET /api/ai/chats
const getChats = async (req, res) => {
  const { scope = 'global' } = req.query;
  const chats = await Chat.find({ user: req.user._id, scope })
    .select('title scope updatedAt messages')
    .sort({ updatedAt: -1 })
    .limit(20);

  const preview = chats.map(c => ({
    _id: c._id,
    title: c.title,
    scope: c.scope,
    updatedAt: c.updatedAt,
    lastMessage: c.messages[c.messages.length - 1],
    messageCount: c.messages.length,
  }));

  res.json({ chats: preview });
};

// GET /api/ai/chats/:id
const getChat = async (req, res) => {
  const chat = await Chat.findOne({ _id: req.params.id, user: req.user._id });
  if (!chat) return res.status(404).json({ error: 'Chat not found' });
  res.json({ chat });
};

// DELETE /api/ai/chats/:id
const deleteChat = async (req, res) => {
  await Chat.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  res.json({ message: 'Chat deleted' });
};

// POST /api/ai/reindex — re-embed all notes using LangChain
const reindexAll = async (req, res) => {
  const notes = await Note.find({ user: req.user._id });
  res.json({ message: `Reindexing ${notes.length} notes in background...`, count: notes.length });

  setImmediate(async () => {
    const results = await reindexUserNotes(req.user._id);
    console.log('[Reindex] Complete:', results);
  });
};

// GET /api/ai/debug — check indexing state
const debugIndex = async (req, res) => {
  const userId = req.user._id;
  const report = { userId: userId.toString() };

  report.mongo = {
    notes: await Note.countDocuments({ user: userId }),
    files: await File.countDocuments({ user: userId }),
    notesWithEmbedding: await Note.countDocuments({ user: userId, embeddingId: { $ne: null } }),
    filesProcessed: await File.countDocuments({ user: userId, isProcessed: true }),
  };

  try {
    const { getNotesVectorStore, getFilesVectorStore } = require('../config/langchain');
    const notesStore = await getNotesVectorStore();
    const filesStore = await getFilesVectorStore();

    // Query a small set to check what's there
    const notesCollection = notesStore._collection;
    const filesCollection = filesStore._collection;

    if (notesCollection) {
      const all = await notesCollection.get();
      const userDocs = all.metadatas?.filter(m => m?.userId === userId.toString()) || [];
      report.chroma = {
        notesTotal: all.ids?.length || 0,
        notesForUser: userDocs.length,
      };
    }

    if (filesCollection) {
      const all = await filesCollection.get();
      const userDocs = all.metadatas?.filter(m => m?.userId === userId.toString()) || [];
      report.chroma.filesTotal = all.ids?.length || 0;
      report.chroma.filesForUser = userDocs.length;
    }
  } catch (e) {
    report.chroma = { error: e.message };
  }

  report.recommendation = report.mongo.notesWithEmbedding === 0
    ? 'No notes indexed yet. POST /api/ai/reindex to index all your notes.'
    : report.chroma?.notesForUser === 0
    ? 'Notes have embedding IDs in MongoDB but ChromaDB is empty. POST /api/ai/reindex to re-index.'
    : 'Index looks healthy.';

  res.json(report);
};

module.exports = {
  globalChat, noteChat, summarizeNote, summarizeFile,
  getChats, getChat, deleteChat, reindexAll, debugIndex,
};
