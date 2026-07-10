/**
 * ragService.js
 * Core LangChain RAG pipeline for MemoDock.
 *
 * Pipeline:
 *   User query
 *     → GoogleGenerativeAIEmbeddings (embed query)
 *     → Chroma vector store (retrieve top-k docs)
 *     → Build prompt with context
 *     → ChatGoogleGenerativeAI (generate answer)
 *     → Return answer + source citations
 */

const { HumanMessage, SystemMessage } = require('@langchain/core/messages');
const { StringOutputParser } = require('@langchain/core/output_parsers');
const { PromptTemplate } = require('@langchain/core/prompts');
const { RunnableSequence, RunnablePassthrough } = require('@langchain/core/runnables');
const { getLLM, getNotesVectorStore, getFilesVectorStore } = require('../config/langchain');
const Note = require('../models/Note');

// ── Retrieve relevant docs from ChromaDB ─────────────────────────────────────

/**
 * Retrieve relevant documents from notes + files vector stores.
 * Falls back to MongoDB keyword search if ChromaDB has nothing.
 */
const retrieveDocs = async (query, userId, noteId = null, k = 5) => {
  const sources = [];

  // 1. Notes vector store
  try {
    const notesStore = await getNotesVectorStore();
    const filter = noteId
      ? { userId: { $eq: userId }, noteId: { $eq: noteId } }
      : { userId: { $eq: userId } };

    let docs = [];
    try {
      docs = await notesStore.similaritySearch(query, Math.min(k, 3), filter);
    } catch {
      // Filter failed — search without filter and JS-filter
      const allDocs = await notesStore.similaritySearch(query, 10);
      docs = allDocs
        .filter(d => d.metadata?.userId === userId)
        .slice(0, 3);
    }

    docs.forEach(doc => {
      sources.push({
        type: 'note',
        id: doc.metadata.noteId,
        title: doc.metadata.title || 'Note',
        content: doc.pageContent.slice(0, 600),
        metadata: doc.metadata,
      });
    });
  } catch (e) {
    console.log('[RAG] Notes vector store skipped:', e.message);
  }

  // 2. Files vector store
  try {
    const filesStore = await getFilesVectorStore();
    const filter = noteId
      ? { userId: { $eq: userId }, noteId: { $eq: noteId } }
      : { userId: { $eq: userId } };

    let docs = [];
    try {
      docs = await filesStore.similaritySearch(query, Math.min(k, 4), filter);
    } catch {
      const allDocs = await filesStore.similaritySearch(query, 10);
      docs = allDocs
        .filter(d => d.metadata?.userId === userId)
        .slice(0, 4);
    }

    docs.forEach(doc => {
      sources.push({
        type: 'file',
        id: doc.metadata.fileId,
        title: doc.metadata.fileName || 'File',
        content: doc.pageContent.slice(0, 600),
        metadata: doc.metadata,
      });
    });
  } catch (e) {
    console.log('[RAG] Files vector store skipped:', e.message);
  }

  // 3. MongoDB keyword fallback if ChromaDB returned nothing
  if (sources.length === 0) {
    console.log('[RAG] ChromaDB empty — falling back to MongoDB keyword search');
    const words = query.split(/\s+/).filter(w => w.length > 2).slice(0, 6);
    if (words.length > 0) {
      const regex = { $regex: words.join('|'), $options: 'i' };
      const notes = await Note.find({
        user: userId,
        $or: [{ title: regex }, { contentText: regex }, { tags: regex }],
      }).limit(5).select('title contentText');

      notes.forEach(n => {
        sources.push({
          type: 'note',
          id: n._id,
          title: n.title,
          content: n.contentText?.slice(0, 600) || '',
          fallback: true,
        });
      });
    }
  }

  return sources;
};

// ── Build context string from sources ────────────────────────────────────────

const buildContext = (sources) => {
  if (sources.length === 0) return null;
  return sources
    .map(s => `[Source: ${s.title}]\n${s.content}`)
    .join('\n\n---\n\n');
};

// ── Global RAG chain ─────────────────────────────────────────────────────────

/**
 * Run a global RAG query over the entire user knowledge base.
 * Uses LangChain's RunnableSequence for the pipeline.
 */
const runGlobalRAG = async (query, userId, chatHistory = []) => {
  const sources = await retrieveDocs(query, userId.toString(), null, 5);
  const context = buildContext(sources);

  const systemText = context
    ? `You are MemoDock AI, a helpful assistant with access to the user's personal knowledge base.
Answer questions using the provided context. Be concise and mention which source the info came from.
If the context doesn't fully answer the question, supplement with general knowledge and say so.

CONTEXT FROM USER'S KNOWLEDGE BASE:
${context}`
    : `You are MemoDock AI. The user's knowledge base appears empty or no matching content was found.
Answer helpfully using general knowledge. Suggest the user add notes or upload files for personalized answers.`;

  // Build LangChain messages
  const messages = [
    new SystemMessage(systemText),
    ...chatHistory.slice(-10).map(m =>
      m.role === 'user'
        ? new HumanMessage(m.content)
        : new SystemMessage(`Assistant previously said: ${m.content}`)
    ),
    new HumanMessage(query),
  ];

  const llm = getLLM();
  const response = await llm.invoke(messages);

  return {
    answer: response.content,
    sources,
  };
};

// ── Note-scoped RAG chain ────────────────────────────────────────────────────

/**
 * Run a RAG query scoped to a single note and its attached files.
 */
const runNoteRAG = async (query, userId, noteId, noteContent, chatHistory = []) => {
  // Get file sources scoped to this note
  const sources = await retrieveDocs(query, userId.toString(), noteId, 4);
  const fileSources = sources.filter(s => s.type === 'file');

  const fileContext = fileSources.length > 0
    ? '\nATTACHED FILES:\n' + fileSources
        .map(s => `[File: ${s.title}]\n${s.content}`)
        .join('\n\n---\n\n')
    : '';

  const systemText = `You are MemoDock AI. Answer questions about this specific note and its attached files only.
Be concise and accurate. If the answer is not in the content, clearly say so.

NOTE CONTENT:
${noteContent}
${fileContext}`;

  const messages = [
    new SystemMessage(systemText),
    ...chatHistory.slice(-10).map(m =>
      m.role === 'user'
        ? new HumanMessage(m.content)
        : new SystemMessage(`Assistant previously said: ${m.content}`)
    ),
    new HumanMessage(query),
  ];

  const llm = getLLM();
  const response = await llm.invoke(messages);

  return {
    answer: response.content,
    sources: fileSources,
  };
};

// ── Summarization chain ──────────────────────────────────────────────────────

/**
 * Summarize content using a LangChain PromptTemplate + LLM chain.
 */
const summarizeContent = async (content, type = 'short') => {
  const templates = {
    short: `Summarize the following content in 2-5 concise sentences:

{content}

Summary:`,
    detailed: `Write a detailed, paragraph-based summary of the following content:

{content}

Detailed Summary:`,
    keypoints: `Extract 5-8 key bullet points from the following content. Start each with "• ":

{content}

Key Points:`,
  };

  const template = templates[type] || templates.short;

  // LangChain pipeline: PromptTemplate → LLM → StringOutputParser
  const prompt = PromptTemplate.fromTemplate(template);
  const llm = getLLM();
  const outputParser = new StringOutputParser();

  const chain = RunnableSequence.from([
    prompt,
    llm,
    outputParser,
  ]);

  const result = await chain.invoke({ content });
  return result;
};

module.exports = { retrieveDocs, runGlobalRAG, runNoteRAG, summarizeContent };
