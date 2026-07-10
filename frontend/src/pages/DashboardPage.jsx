import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { FileText, CheckSquare, Bell, Bot, Clock, AlertCircle, Plus } from 'lucide-react';
import { format } from 'date-fns';

const StatCard = ({ label, value, color = 'blue', icon: Icon }) => (
  <div className="card p-4 flex items-center gap-4">
    <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-${color}-50`}>
      <Icon className={`w-5 h-5 text-${color}-600`} />
    </div>
    <div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-500">{label}</p>
    </div>
  </div>
);

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get('/dashboard').then(r => setData(r.data)).finally(() => setLoading(false));
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (search.trim()) navigate(`/notes?search=${encodeURIComponent(search)}`);
  };

  if (loading) return (
    <div className="p-8 flex items-center justify-center min-h-64">
      <div className="w-6 h-6 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const { stats, recentNotes, upcomingReminders, overdueTodos } = data || {};

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
          {user?.name?.split(' ')[0]} 👋
        </h1>
        <p className="text-gray-500 text-sm mt-1">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          type="text" className="input flex-1" placeholder="Search notes, files, todos…"
          value={search} onChange={e => setSearch(e.target.value)}
        />
        <button type="submit" className="btn-primary">Search</button>
        <Link to="/ai" className="btn-secondary flex items-center gap-2">
          <Bot className="w-4 h-4" /> Ask AI
        </Link>
      </form>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label="Total notes"       value={stats?.totalNotes ?? 0}     icon={FileText}    color="blue" />
        <StatCard label="Uploaded files"    value={stats?.totalFiles ?? 0}     icon={FileText}    color="purple" />
        <StatCard label="Pending todos"     value={stats?.pendingTodos ?? 0}   icon={CheckSquare} color="amber" />
        <StatCard label="In progress"       value={stats?.inProgressTodos ?? 0} icon={Clock}      color="blue" />
        <StatCard label="Completed"         value={stats?.completedTodos ?? 0} icon={CheckSquare} color="green" />
        <StatCard label="Total tasks"       value={stats?.totalTodos ?? 0}     icon={CheckSquare} color="gray" />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Recent notes */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Recent notes</h2>
            <Link to="/notes" className="text-sm text-primary-600 hover:underline">View all</Link>
          </div>
          {recentNotes?.length === 0 ? (
            <div className="text-center py-6 text-gray-400">
              <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No notes yet</p>
              <Link to="/notes" className="btn-primary mt-3 text-xs">
                <Plus className="w-3 h-3" /> New note
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {recentNotes?.map(note => (
                <li key={note._id}>
                  <Link to={`/notes/${note._id}`} className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors">
                    <FileText className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{note.title}</p>
                      <p className="text-xs text-gray-400">{format(new Date(note.updatedAt), 'MMM d, yyyy')}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Upcoming reminders */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Upcoming reminders</h2>
            <Link to="/reminders" className="text-sm text-primary-600 hover:underline">View all</Link>
          </div>
          {upcomingReminders?.length === 0 ? (
            <div className="text-center py-6 text-gray-400">
              <Bell className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No upcoming reminders</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {upcomingReminders?.map(r => (
                <li key={r._id} className="flex items-start gap-3 p-2 rounded-lg bg-amber-50">
                  <Bell className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">{r.title}</p>
                    <p className="text-xs text-amber-600">{format(new Date(r.reminderAt), 'MMM d · h:mm a')}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Overdue todos */}
        {overdueTodos?.length > 0 && (
          <div className="card p-5 md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <h2 className="font-semibold text-red-700">Overdue tasks</h2>
            </div>
            <ul className="space-y-2">
              {overdueTodos.map(t => (
                <li key={t._id} className="flex items-center gap-3 p-2 rounded-lg bg-red-50">
                  <CheckSquare className="w-4 h-4 text-red-400 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{t.title}</p>
                    <p className="text-xs text-red-500">Due {format(new Date(t.dueDate), 'MMM d, yyyy')}</p>
                  </div>
                  <Link to="/todos" className="text-xs text-primary-600 hover:underline flex-shrink-0">View</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
