const router = require('express').Router();
const {
  globalChat, noteChat, summarizeNote, summarizeFile,
  getChats, getChat, deleteChat, reindexAll, debugIndex,
} = require('../controllers/aiController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.post('/chat/global', globalChat);
router.post('/chat/note/:noteId', noteChat);
router.post('/summarize/note/:noteId', summarizeNote);
router.post('/summarize/file/:fileId', summarizeFile);
router.get('/chats', getChats);
router.route('/chats/:id').get(getChat).delete(deleteChat);
router.post('/reindex', reindexAll);
router.get('/debug', debugIndex);

module.exports = router;
