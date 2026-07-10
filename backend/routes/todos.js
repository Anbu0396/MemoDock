const router = require('express').Router();
const { getTodos, getTodo, createTodo, updateTodo, deleteTodo, updateStatus } = require('../controllers/todosController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.route('/').get(getTodos).post(createTodo);
router.route('/:id').get(getTodo).put(updateTodo).delete(deleteTodo);
router.patch('/:id/status', updateStatus);

module.exports = router;
