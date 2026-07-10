const { ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings } = require('@langchain/google-genai');
const { Chroma } = require('@langchain/community/vectorstores/chroma');

let llm = null;
let embeddings = null;

// ── LLM ──────────────────────────────────────────────────────────────────────
const getLLM = () => {
  if (!llm) {
    if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not set');
    llm = new ChatGoogleGenerativeAI({
      model: 'gemini-1.5-flash',
      apiKey: process.env.GEMINI_API_KEY,
      temperature: 0.3,
      maxOutputTokens: 2048,
    });
  }
  return llm;
};

// ── Embeddings ────────────────────────────────────────────────────────────────
const getEmbeddings = () => {
  if (!embeddings) {
    if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not set');
    embeddings = new GoogleGenerativeAIEmbeddings({
      model: 'text-embedding-004',
      apiKey: process.env.GEMINI_API_KEY,
    });
  }
  return embeddings;
};

// ── Vector stores ─────────────────────────────────────────────────────────────

// Get the notes vector store
const getNotesVectorStore = async () => {
  return new Chroma(getEmbeddings(), {
    collectionName: process.env.CHROMA_COLLECTION_NOTES || 'memodock_notes',
    url: process.env.CHROMA_URL || 'http://localhost:8000',
    collectionMetadata: { 'hnsw:space': 'cosine' },
  });
};

// Get the files vector store
const getFilesVectorStore = async () => {
  return new Chroma(getEmbeddings(), {
    collectionName: process.env.CHROMA_COLLECTION_FILES || 'memodock_files',
    url: process.env.CHROMA_URL || 'http://localhost:8000',
    collectionMetadata: { 'hnsw:space': 'cosine' },
  });
};

// Embed a single text string and return the vector
const embedText = async (text) => {
  const emb = getEmbeddings();
  return emb.embedQuery(text);
};

module.exports = {
  getLLM,
  getEmbeddings,
  getNotesVectorStore,
  getFilesVectorStore,
  embedText,
};
