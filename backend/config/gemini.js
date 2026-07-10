const { GoogleGenerativeAI } = require('@google/generative-ai');

let genAI = null;

const getGeminiClient = () => {
  if (!genAI) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not set in environment variables');
    }
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return genAI;
};

const getChatModel = () => {
  return getGeminiClient().getGenerativeModel({ model: 'gemini-2.5-flash' });
};

const getEmbeddingModel = () => {
  return getGeminiClient().getGenerativeModel({ model: 'text-embedding-004' });
};

const generateEmbedding = async (text) => {
  const model = getEmbeddingModel();
  const result = await model.embedContent(text);
  return result.embedding.values;
};

module.exports = { getGeminiClient, getChatModel, getEmbeddingModel, generateEmbedding };
