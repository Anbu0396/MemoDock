import React, { useEffect, useState } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { Plus, Bell, Trash2, Edit2, X, Clock } from 'lucide-react';
import { format, isPast, formatDistanceToNow } from 'date-fns';

const EMPTY_FORM = { title: '', date: '', time: '', relatedNote: '', relatedTodo: '' };

export default function RemindersPage() {
  const [reminders, setReminders] = useState([]);
  const [notes, setNotes] = useState([]);
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editReminder, setEditReminder] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/reminders'),
      api.get('/notes', { params: { limit: 100 } }),
      api.get('/todos'),
    ]).then(([rr, nr, tr]) => {
      setReminders(rr.data.reminders);
      setNotes(nr.data.notes);
      setTodos(tr.data.todos);
    }).finally(() => setLoading(false));
  }, []);

  const openCreate = () => { setEditReminder(null); setForm(EMPTY_FORM); setShowModal(true); };
  const openEdit = (r) => {
    const dt = new Date(r.reminderAt);
    setEditReminder(r);
    setForm({
      title: r.title,
      date: dt.toISOString().slice(0, 10),
      time: dt.toTimeString().slice(0, 5),
      relatedNote: r.relatedNote?._id || '',
      relatedTodo: r.relatedTodo?._id || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.date || !form.time) return toast.error('Date and time are required');
    setSaving(true);
    try {
      const reminderAt = new Date(`${form.date}T${form.time}`).toISOString();
      const payload = {
        title: form.title,
        reminderAt,
        relatedNote: form.relatedNote || null,
        relatedTodo: form.relatedTodo || null,
      };
      if (editReminder) {
        const { data } = await api.put(`/reminders/${editReminder._id}`, payload);
        setReminders(r => r.map(x => x._id === editReminder._id ? data.reminder : x));
        toast.success('Reminder updated');
      } else {
        const { data } = await api.post('/reminders', payload);
        setReminders(r => [...r, data.reminder].sort((a, b) => new Date(a.reminderAt) - new Date(b.reminderAt)));
        toast.success('Reminder created');
      }
      setShowModal(false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save reminder');
    } finally { setSaving(false); }
  };

  const deleteReminder = async (id) => {
    if (!window.confirm('Delete this reminder?')) return;
    await api.delete(`/reminders/${id}`);
    setReminders(r => r.filter(x => x._id !== id));
    toast.success('Reminder deleted');
  };

  const upcoming = reminders.filter(r => !isPast(new Date(r.reminderAt)));
  const past = reminders.filter(r => isPast(new Date(r.reminderAt)));

  const ReminderCard = ({ r }) => (
    <div className={`card p-4 flex items-start gap-3 ${isPast(new Date(r.reminderAt)) ? 'opacity-50' : ''}`}>
      <Bell className={`w-4 h-4 flex-shrink-0 mt-0.5 ${isPast(new Date(r.reminderAt)) ? 'text-gray-400' : 'text-amber-500'}`} />
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm text-gray-900">{r.title}</p>
        <div className="flex flex-wrap gap-2 mt-1">
          <span className="badge-gray flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {format(new Date(r.reminderAt), 'MMM d, yyyy · h:mm a')}
          </span>
          {!isPast(new Date(r.reminderAt)) && (
            <span className="badge-amber">
              in {formatDistanceToNow(new Date(r.reminderAt))}
            </span>
          )}
        </div>
        {r.relatedNote && <p className="text-xs text-gray-400 mt-1">📄 {r.relatedNote.title}</p>}
        {r.relatedTodo && <p className="text-xs text-gray-400">✅ {r.relatedTodo.title}</p>}
      </div>
      <div className="flex gap-1 flex-shrink-0">
        <button onClick={() => openEdit(r)} className="btn-ghost py-1 px-1.5">
          <Edit2 className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => deleteReminder(r._id)} className="btn-ghost py-1 px-1.5 text-red-400 hover:bg-red-50">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Reminders</h1>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="w-4 h-4" /> New reminder
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : reminders.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <Bell className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No reminders yet</p>
          <button onClick={openCreate} className="btn-primary mt-4">
            <Plus className="w-4 h-4" /> Create reminder
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {upcoming.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Upcoming</h2>
              <div className="space-y-2">{upcoming.map(r => <ReminderCard key={r._id} r={r} />)}</div>
            </div>
          )}
          {past.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Past</h2>
              <div className="space-y-2">{past.map(r => <ReminderCard key={r._id} r={r} />)}</div>
            </div>
          )}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="card p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-gray-900">{editReminder ? 'Edit reminder' : 'New reminder'}</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                <input type="text" className="input" required
                  value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
                  <input type="date" className="input" required
                    value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Time *</label>
                  <input type="time" className="input" required
                    value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Related note (optional)</label>
                <select className="input" value={form.relatedNote} onChange={e => setForm(f => ({ ...f, relatedNote: e.target.value }))}>
                  <option value="">None</option>
                  {notes.map(n => <option key={n._id} value={n._id}>{n.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Related task (optional)</label>
                <select className="input" value={form.relatedTodo} onChange={e => setForm(f => ({ ...f, relatedTodo: e.target.value }))}>
                  <option value="">None</option>
                  {todos.map(t => <option key={t._id} value={t._id}>{t.title}</option>)}
                </select>
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editReminder ? 'Save changes' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
