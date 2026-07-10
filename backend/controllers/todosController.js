const Todo = require('../models/Todo');

// GET /api/todos
const getTodos = async (req, res) => {
  const { status, priority, page = 1, limit = 50 } = req.query;
  const query = { user: req.user._id };

  if (status) query.status = status;
  if (priority) query.priority = priority;

  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [todos, total] = await Promise.all([
    Todo.find(query)
      .populate('linkedNote', 'title')
      .sort({ dueDate: 1, priority: -1, createdAt: -1 })
      .skip(skip).limit(parseInt(limit)),
    Todo.countDocuments(query),
  ]);

  res.json({ todos, total });
};

// GET /api/todos/:id
const getTodo = async (req, res) => {
  const todo = await Todo.findOne({ _id: req.params.id, user: req.user._id })
    .populate('linkedNote', 'title');
  if (!todo) return res.status(404).json({ error: 'Todo not found' });
  res.json({ todo });
};

// POST /api/todos
const createTodo = async (req, res) => {
  const { title, description, dueDate, priority, status, linkedNote } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });

  const todo = await Todo.create({
    user: req.user._id,
    title, description, dueDate, priority, status, linkedNote: linkedNote || null,
  });

  await todo.populate('linkedNote', 'title');
  res.status(201).json({ todo });
};

// PUT /api/todos/:id
const updateTodo = async (req, res) => {
  const { title, description, dueDate, priority, status, linkedNote } = req.body;
  const todo = await Todo.findOne({ _id: req.params.id, user: req.user._id });
  if (!todo) return res.status(404).json({ error: 'Todo not found' });

  if (title !== undefined) todo.title = title;
  if (description !== undefined) todo.description = description;
  if (dueDate !== undefined) todo.dueDate = dueDate;
  if (priority !== undefined) todo.priority = priority;
  if (linkedNote !== undefined) todo.linkedNote = linkedNote || null;

  if (status !== undefined) {
    todo.status = status;
    if (status === 'completed' && !todo.completedAt) todo.completedAt = new Date();
    if (status !== 'completed') todo.completedAt = null;
  }

  await todo.save();
  await todo.populate('linkedNote', 'title');
  res.json({ todo });
};

// DELETE /api/todos/:id
const deleteTodo = async (req, res) => {
  const todo = await Todo.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!todo) return res.status(404).json({ error: 'Todo not found' });
  res.json({ message: 'Todo deleted' });
};

// PATCH /api/todos/:id/status
const updateStatus = async (req, res) => {
  const { status } = req.body;
  const valid = ['pending', 'in-progress', 'completed'];
  if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });

  const todo = await Todo.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    {
      status,
      completedAt: status === 'completed' ? new Date() : null,
    },
    { new: true }
  ).populate('linkedNote', 'title');

  if (!todo) return res.status(404).json({ error: 'Todo not found' });
  res.json({ todo });
};

module.exports = { getTodos, getTodo, createTodo, updateTodo, deleteTodo, updateStatus };
