const Note = require('../models/Note');
const File = require('../models/File');
const Todo = require('../models/Todo');
const Reminder = require('../models/Reminder');

// GET /api/dashboard
const getDashboard = async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    totalNotes,
    totalFiles,
    totalTodos,
    pendingTodos,
    inProgressTodos,
    completedTodos,
    recentNotes,
    upcomingReminders,
    overdueTodos,
  ] = await Promise.all([
    Note.countDocuments({ user: userId }),
    File.countDocuments({ user: userId }),
    Todo.countDocuments({ user: userId }),
    Todo.countDocuments({ user: userId, status: 'pending' }),
    Todo.countDocuments({ user: userId, status: 'in-progress' }),
    Todo.countDocuments({ user: userId, status: 'completed' }),
    Note.find({ user: userId }).sort({ updatedAt: -1 }).limit(5).select('title tags updatedAt color'),
    Reminder.find({ user: userId, reminderAt: { $gte: now, $lte: nextWeek }, isTriggered: false })
      .populate('relatedNote', 'title')
      .populate('relatedTodo', 'title')
      .sort({ reminderAt: 1 }).limit(5),
    Todo.find({ user: userId, status: { $ne: 'completed' }, dueDate: { $lt: now } })
      .populate('linkedNote', 'title')
      .sort({ dueDate: 1 }).limit(5),
  ]);

  res.json({
    stats: { totalNotes, totalFiles, totalTodos, pendingTodos, inProgressTodos, completedTodos },
    recentNotes,
    upcomingReminders,
    overdueTodos,
  });
};

module.exports = { getDashboard };
