const Reminder = require('../models/Reminder');

// GET /api/reminders
const getReminders = async (req, res) => {
  const { upcoming } = req.query;
  const query = { user: req.user._id };

  if (upcoming === 'true') {
    query.reminderAt = { $gte: new Date() };
    query.isTriggered = false;
  }

  const reminders = await Reminder.find(query)
    .populate('relatedNote', 'title')
    .populate('relatedTodo', 'title')
    .sort({ reminderAt: 1 });

  res.json({ reminders });
};

// POST /api/reminders
const createReminder = async (req, res) => {
  const { title, reminderAt, relatedTodo, relatedNote } = req.body;
  if (!title || !reminderAt) return res.status(400).json({ error: 'Title and date/time are required' });

  const reminder = await Reminder.create({
    user: req.user._id,
    title, reminderAt,
    relatedTodo: relatedTodo || null,
    relatedNote: relatedNote || null,
  });

  await reminder.populate('relatedNote', 'title');
  await reminder.populate('relatedTodo', 'title');
  res.status(201).json({ reminder });
};

// PUT /api/reminders/:id
const updateReminder = async (req, res) => {
  const { title, reminderAt, relatedTodo, relatedNote } = req.body;
  const reminder = await Reminder.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { title, reminderAt, relatedTodo: relatedTodo || null, relatedNote: relatedNote || null },
    { new: true, runValidators: true }
  ).populate('relatedNote', 'title').populate('relatedTodo', 'title');

  if (!reminder) return res.status(404).json({ error: 'Reminder not found' });
  res.json({ reminder });
};

// DELETE /api/reminders/:id
const deleteReminder = async (req, res) => {
  const reminder = await Reminder.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!reminder) return res.status(404).json({ error: 'Reminder not found' });
  res.json({ message: 'Reminder deleted' });
};

module.exports = { getReminders, createReminder, updateReminder, deleteReminder };
