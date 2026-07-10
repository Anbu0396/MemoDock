import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { Plus, CheckSquare, Trash2, Edit2, X, Check, Clock, AlertCircle } from 'lucide-react';
import { format, isPast } from 'date-fns';

const PRIORITY_COLORS = {
  low: 'badge-gray', medium: 'badge-blue', high: 'badge-red',
};
const STATUS_COLORS = {
  pending: 'badge-amber', 'in-progress': 'badge-blue', completed: 'badge-green',
};

const EMPTY_FORM = { title: '', description: '', dueDate: '', priority: 'medium', status: 'pending', linkedNote: '' };

export default function TodosPage() {
  const [todos, setTodos] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editTodo, setEditTodo] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchTodos = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterStatus) params.status = filterStatus;
      if (filterPriority) params.priority = filterPriority;
      const { data } = await api.get('/todos', { params });
      setTodos(data.todos);
    } finally { setLoading(false); }
  }, [filterStatus, filterPriority]);

  useEffect(() => { fetchTodos(); }, [fetchTodos]);
  useEffect(() => {
    api.get('/notes', { params: { limit: 100 } }).then(r => setNotes(r.data.notes));
  }, []);

  const openCreate = () => { setEditTodo(null); setForm(EMPTY_FORM); setShowModal(true); };
  const openEdit = (todo) => {
    setEditTodo(todo);
    setForm({
      title: todo.title,
      description: todo.description || '',
      dueDate: todo.dueDate ? todo.dueDate.slice(0, 10) : '',
      priority: todo.priority,
      status: todo.status,
      linkedNote: todo.linkedNote?._id || '',
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        dueDate: form.dueDate || null,
        linkedNote: form.linkedNote || null,
      };
      if (editTodo) {
        const { data } = await api.put(`/todos/${editTodo._id}`, payload);
        setTodos(t => t.map(x => x._id === editTodo._id ? data.todo : x));
        toast.success('Task updated');
      } else {
        const { data } = await api.post('/todos', payload);
        setTodos(t => [data.todo, ...t]);
        toast.success('Task created');
      }
      setShowModal(false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save task');
    } finally { setSaving(false); }
  };

  const deleteTodo = async (id) => {
    if (!window.confirm('Delete this task?')) return;
    await api.delete(`/todos/${id}`);
    setTodos(t => t.filter(x => x._id !== id));
    toast.success('Task deleted');
  };

  const cycleStatus = async (todo) => {
    const cycle = { pending: 'in-progress', 'in-progress': 'completed', completed: 'pending' };
    const newStatus = cycle[todo.status];
    const { data } = await api.patch(`/todos/${todo._id}/status`, { status: newStatus });
    setTodos(t => t.map(x => x._id === todo._id ? data.todo : x));
  };

  const StatusIcon = ({ status }) => {
    if (status === 'completed') return <Check className="w-4 h-4 text-green-600" />;
    if (status === 'in-progress') return <Clock className="w-4 h-4 text-blue-600" />;
    return <div className="w-4 h-4 rounded-full border-2 border-gray-300" />;
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Todos</h1>
        <button onClick={openCreate} className="btn-primary">
          <Plus className="w-4 h-4" /> New task
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <select className="input w-auto text-sm" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="in-progress">In progress</option>
          <option value="completed">Completed</option>
        </select>
        <select className="input w-auto text-sm" value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
          <option value="">All priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* Todo list */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : todos.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <CheckSquare className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No tasks found</p>
          <button onClick={openCreate} className="btn-primary mt-4">
            <Plus className="w-4 h-4" /> Create task
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {todos.map(todo => {
            const isOverdue = todo.dueDate && isPast(new Date(todo.dueDate)) && todo.status !== 'completed';
            return (
              <div key={todo._id}
                className={`card p-4 flex items-start gap-3 ${todo.status === 'completed' ? 'opacity-60' : ''}`}>
                <button onClick={() => cycleStatus(todo)} className="mt-0.5 flex-shrink-0">
                  <StatusIcon status={todo.status} />
                </button>
                <div className="flex-1 min-w-0">
                  <p className={`font-medium text-sm ${todo.status === 'completed' ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                    {todo.title}
                  </p>
                  {todo.description && (
                    <p className="text-xs text-gray-500 mt-0.5 truncate">{todo.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <span className={STATUS_COLORS[todo.status]}>{todo.status}</span>
                    <span className={PRIORITY_COLORS[todo.priority]}>{todo.priority}</span>
                    {todo.dueDate && (
                      <span className={`badge ${isOverdue ? 'badge-red' : 'badge-gray'} flex items-center gap-1`}>
                        {isOverdue && <AlertCircle className="w-3 h-3" />}
                        {format(new Date(todo.dueDate), 'MMM d, yyyy')}
                      </span>
                    )}
                    {todo.linkedNote && (
                      <span className="badge-blue truncate max-w-32">📄 {todo.linkedNote.title}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button onClick={() => openEdit(todo)} className="btn-ghost py-1 px-1.5">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => deleteTodo(todo._id)} className="btn-ghost py-1 px-1.5 text-red-400 hover:bg-red-50">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="card p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-gray-900">{editTodo ? 'Edit task' : 'New task'}</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                <input type="text" className="input" required
                  value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea className="input resize-none" rows={3}
                  value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Priority</label>
                  <select className="input" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select className="input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                    <option value="pending">Pending</option>
                    <option value="in-progress">In progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Due date</label>
                <input type="date" className="input"
                  value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Link to note (optional)</label>
                <select className="input" value={form.linkedNote} onChange={e => setForm(f => ({ ...f, linkedNote: e.target.value }))}>
                  <option value="">None</option>
                  {notes.map(n => <option key={n._id} value={n._id}>{n.title}</option>)}
                </select>
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editTodo ? 'Save changes' : 'Create task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
