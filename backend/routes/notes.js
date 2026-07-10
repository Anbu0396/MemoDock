const router = require('express').Router();
const { getNotes, getNote, createNote, updateNote, deleteNote, getTags } = require('../controllers/notesController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/tags', getTags);
router.route('/').get(getNotes).post(createNote);
router.route('/:id').get(getNote).put(updateNote).delete(deleteNote);

module.exports = router;
