const path = require('path');
const fs = require('fs');
const File = require('../models/File');
const Note = require('../models/Note');
const { indexFile, deleteFileIndex } = require('../services/indexService');
const { UPLOAD_DIR } = require('../middleware/upload');

// GET /api/files/note/:noteId
const getFilesForNote = async (req, res) => {
  const note = await Note.findOne({ _id: req.params.noteId, user: req.user._id });
  if (!note) return res.status(404).json({ error: 'Note not found' });

  const files = await File.find({ note: req.params.noteId, user: req.user._id })
    .sort({ createdAt: -1 });
  res.json({ files });
};

// POST /api/files/upload/:noteId
const uploadFile = async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const note = await Note.findOne({ _id: req.params.noteId, user: req.user._id });
  if (!note) {
    fs.unlinkSync(req.file.path);
    return res.status(404).json({ error: 'Note not found' });
  }

  const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');
  const fileTypeMap = { pdf: 'pdf', docx: 'docx', pptx: 'pptx', txt: 'txt' };
  const fileType = fileTypeMap[ext];

  if (!fileType) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: 'Unsupported file type' });
  }

  const file = await File.create({
    user: req.user._id,
    note: note._id,
    originalName: req.file.originalname,
    storageName: req.file.filename,
    mimeType: req.file.mimetype,
    fileType,
    size: req.file.size,
    storagePath: req.file.path,
  });

  // Parse and index in background using LangChain
  setImmediate(() => parseAndIndexFile(file));

  res.status(201).json({ file });
};

// DELETE /api/files/:id
const deleteFile = async (req, res) => {
  const file = await File.findOne({ _id: req.params.id, user: req.user._id });
  if (!file) return res.status(404).json({ error: 'File not found' });

  // Delete from disk
  if (fs.existsSync(file.storagePath)) {
    fs.unlinkSync(file.storagePath);
  }

  // Remove from ChromaDB using LangChain indexService
  if (file.chunkIds?.length > 0) {
    setImmediate(() => deleteFileIndex(file.chunkIds));
  }

  await file.deleteOne();
  res.json({ message: 'File deleted' });
};

// GET /api/files/download/:id
const downloadFile = async (req, res) => {
  const file = await File.findOne({ _id: req.params.id, user: req.user._id });
  if (!file) return res.status(404).json({ error: 'File not found' });
  if (!fs.existsSync(file.storagePath)) {
    return res.status(404).json({ error: 'File no longer exists on disk' });
  }
  res.download(file.storagePath, file.originalName);
};

// ── Internal helpers ──────────────────────────────────────────────────────────

// Parse raw text from uploaded file
const parseFileContent = async (file) => {
  const { storagePath, fileType } = file;

  if (fileType === 'txt') {
    return fs.readFileSync(storagePath, 'utf8');
  }

  if (fileType === 'pdf') {
    const pdfParse = require('pdf-parse');
    const buffer = fs.readFileSync(storagePath);
    const data = await pdfParse(buffer);
    return data.text;
  }

  if (fileType === 'docx') {
    const mammoth = require('mammoth');
    const result = await mammoth.extractRawText({ path: storagePath });
    return result.value;
  }

  if (fileType === 'pptx') {
    const officeparser = require('officeparser');
    return new Promise((resolve, reject) => {
      officeparser.parseOffice(storagePath, (data, err) => {
        if (err) reject(err);
        else resolve(data);
      });
    });
  }

  return '';
};

/**
 * Full pipeline:
 * 1. Parse file content (pdf-parse / mammoth / officeparser)
 * 2. Pass raw text to LangChain indexService
 * 3. indexService uses RecursiveCharacterTextSplitter + ChromaDB
 * 4. Save chunk IDs back to MongoDB
 */
const parseAndIndexFile = async (fileDoc) => {
  try {
    console.log(`[File] Parsing: ${fileDoc.originalName}`);
    const text = await parseFileContent(fileDoc);

    if (!text || text.trim().length < 20) {
      console.log(`[File] No content extracted from: ${fileDoc.originalName}`);
      await File.findByIdAndUpdate(fileDoc._id, { isProcessed: true, parsedContent: '' });
      return;
    }

    // Save parsed text to MongoDB (for summarization)
    await File.findByIdAndUpdate(fileDoc._id, { parsedContent: text.slice(0, 50000) });

    // Hand off to LangChain indexService for chunking + embedding
    const chunkIds = await indexFile(fileDoc, text);

    await File.findByIdAndUpdate(fileDoc._id, {
      chunkIds,
      isProcessed: true,
      processingError: null,
    });

    console.log(`[File] Done: ${fileDoc.originalName} → ${chunkIds.length} chunks indexed`);
  } catch (error) {
    console.error(`[File] Failed: ${fileDoc.originalName}:`, error.message);
    await File.findByIdAndUpdate(fileDoc._id, {
      processingError: error.message,
      isProcessed: false,
    });
  }
};

module.exports = { getFilesForNote, uploadFile, deleteFile, downloadFile };
