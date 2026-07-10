const router = require('express').Router();
const { getFilesForNote, uploadFile, deleteFile, downloadFile } = require('../controllers/filesController');
const { protect } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

router.use(protect);
router.get('/note/:noteId', getFilesForNote);
router.post('/upload/:noteId', upload.single('file'), uploadFile);
router.get('/download/:id', downloadFile);
router.delete('/:id', deleteFile);

module.exports = router;
