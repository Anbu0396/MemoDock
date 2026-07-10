const { ChromaClient } = require('chromadb');

let client = null;

const getChromaClient = () => {
  if (!client) {
    client = new ChromaClient({ path: process.env.CHROMA_URL || 'http://localhost:8000' });
  }
  return client;
};

const getOrCreateCollection = async (name) => {
  const chroma = getChromaClient();
  try {
    return await chroma.getOrCreateCollection({
      name,
      metadata: { 'hnsw:space': 'cosine' },
    });
  } catch (error) {
    console.error(`ChromaDB collection error (${name}):`, error.message);
    throw error;
  }
};

module.exports = { getChromaClient, getOrCreateCollection };
