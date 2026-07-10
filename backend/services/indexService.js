/**
 * indexService.js
 * LangChain-powered document indexing pipeline for MemoDock.
 *
 * Pipeline:
 *   Raw text
 *     → RecursiveCharacterTextSplitter (smart chunking)
 *     → Document objects with metadata
 *     → GoogleGenerativeAIEmbeddings (embed each chunk)
 *     → Chroma vector store (store with metadata)
 */

const { RecursiveCharacterTextSplitter } = require('langchain/text_splitter');
const { Document } = require('@langchain/core/documents');
const { Chroma } = require('@langchain/community/vectorstores/chroma');
const { getEmbeddings, getNotesVectorStore, getFilesVectorStore } = require('../config/langchain');
const { v4: uuidv4 } = require('uuid');

// ── Note indexing ─────────────────────────────────────────────────────────────

/**
 * Embed a note into the ChromaDB notes collection.
 * Uses a single document (no chunking) since notes are usually short.
 */
const indexNote = async (note) => {
  try {
    const text = `${note.title}\n\n${note.contentText || ''}`.trim();
    if (!text || text.length < 10) return null;

    const embeddingId = note.embeddingId || uuidv4();

    // Create a LangChain Document with metadata
    const doc = new Document({
      pageContent: text.slice(0, 3000),
      metadata: {
        noteId: note._id.toString(),
        userId: note.user.toString(),
        title: note.title,
        type: 'note',
        embeddingId,
      },
    });

    const store = await getNotesVectorStore();

    // Delete old embedding if it exists
    if (note.embeddingId) {
      try {
        await store.delete({ ids: [note.embeddingId] });
      } catch { /* not found — ok */ }
    }

    // Add new document — LangChain handles embedding internally
    await store.addDocuments([doc], { ids: [embeddingId] });

    console.log(`[Index] Note embedded: "${note.title}" (${embeddingId})`);
    return embeddingId;
  } catch (error) {
    console.error(`[Index] Note embed failed for "${note.title}":`, error.message);
    return null;
  }
};

/**
 * Remove a note from the ChromaDB notes collection.
 */
const deleteNoteIndex = async (embeddingId) => {
  try {
    const store = await getNotesVectorStore();
    await store.delete({ ids: [embeddingId] });
    console.log(`[Index] Note removed from index: ${embeddingId}`);
  } catch (e) {
    console.log('[Index] Note delete from index skipped:', e.message);
  }
};

// ── File indexing ─────────────────────────────────────────────────────────────

/**
 * Chunk and embed a file into the ChromaDB files collection.
 * Uses RecursiveCharacterTextSplitter for smart, overlap-aware chunking.
 */
const indexFile = async (file, parsedText) => {
  if (!parsedText || parsedText.trim().length < 20) return [];

  try {
    // LangChain's smart text splitter — respects paragraph/sentence boundaries
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,       // ~1000 chars per chunk
      chunkOverlap: 150,     // 150 char overlap so context isn't lost at boundaries
      separators: ['\n\n', '\n', '. ', ' ', ''],
    });

    // Split the text into chunks
    const chunks = await splitter.splitText(parsedText);
    console.log(`[Index] File "${file.originalName}" split into ${chunks.length} chunks`);

    if (chunks.length === 0) return [];

    // Create LangChain Document objects with metadata for each chunk
    const docs = chunks.map((chunk, i) => new Document({
      pageContent: chunk,
      metadata: {
        fileId: file._id.toString(),
        noteId: file.note.toString(),
        userId: file.user.toString(),
        fileName: file.originalName,
        fileType: file.fileType,
        chunkIndex: i,
        totalChunks: chunks.length,
        type: 'file',
      },
    }));

    // Generate unique IDs for each chunk
    const chunkIds = chunks.map(() => uuidv4());

    // Add all documents to ChromaDB in one batch call
    // LangChain handles embedding each chunk internally
    const store = await getFilesVectorStore();
    await store.addDocuments(docs, { ids: chunkIds });

    console.log(`[Index] File "${file.originalName}" indexed: ${chunkIds.length} chunks stored`);
    return chunkIds;
  } catch (error) {
    console.error(`[Index] File embed failed for "${file.originalName}":`, error.message);
    return [];
  }
};

/**
 * Remove all chunks of a file from the ChromaDB files collection.
 */
const deleteFileIndex = async (chunkIds) => {
  if (!chunkIds || chunkIds.length === 0) return;
  try {
    const store = await getFilesVectorStore();
    await store.delete({ ids: chunkIds });
    console.log(`[Index] File chunks removed: ${chunkIds.length} chunks`);
  } catch (e) {
    console.log('[Index] File chunk delete skipped:', e.message);
  }
};

// ── Reindex all notes for a user ─────────────────────────────────────────────

/**
 * Re-embed all notes for a user (useful after ChromaDB was reset or notes
 * were created before ChromaDB was running).
 */
const reindexUserNotes = async (userId) => {
  const Note = require('../models/Note');
  const notes = await Note.find({ user: userId });
  const results = { success: 0, failed: 0, total: notes.length };

  for (const note of notes) {
    const embeddingId = await indexNote(note);
    if (embeddingId) {
      await Note.findByIdAndUpdate(note._id, { embeddingId });
      results.success++;
    } else {
      results.failed++;
    }
  }

  return results;
};

module.exports = { indexNote, deleteNoteIndex, indexFile, deleteFileIndex, reindexUserNotes };
