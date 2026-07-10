import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { Plus, FileText, Tag, Search, Pin } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const COLOR_MAP = {
  default: 'bg-white', red: 'bg-red-50', yellow: 'bg-yellow-50',
  green: 'bg-green-50', blue: 'bg-blue-50', purple: 'bg-purple-50', pink: 'bg-pink-50',
};

export default function NotesPage() {
  const [searchParams] = useSearchParams();
  const [notes, setNotes] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [selectedTag, setSelectedTag] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (selectedTag) params.tag = selectedTag;
      const { data } = await api.get('/notes', { params });
      setNotes(data.notes);
    } finally {
      setLoading(false);
    }
  }, [search, selectedTag]);

  useEffect(() => { fetchNotes(); }, [fetchNotes]);
  useEffect(() => { api.get('/notes/tags').then(r => setTags(r.data.tags)); }, []);

  const createNote = async (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const { data } = await api.post('/notes', { title: newTitle });
      setShowModal(false);
      setNewTitle('');
      window.location.href = `/notes/${data.note._id}`;
    } catch {
      toast.error('Failed to create note');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Notes</h1>
        <button onClick={() => setShowModal(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> New note
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text" className="input pl-9" placeholder="Search notes…"
            value={search} onChange={e => setSearch(e.target.value)}
          />
        </div>
        {tags.length > 0 && (
          <select
            className="input w-auto"
            value={selectedTag} onChange={e => setSelectedTag(e.target.value)}
          >
            <option value="">All tags</option>
            {tags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
      </div>

      {/* Tags strip */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setSelectedTag('')}
            className={`badge ${!selectedTag ? 'badge-blue' : 'badge-gray'}`}
          >All</button>
          {tags.map(t => (
            <button
              key={t} onClick={() => setSelectedTag(t === selectedTag ? '' : t)}
              className={`badge ${t === selectedTag ? 'badge-blue' : 'badge-gray'}`}
            ><Tag className="w-3 h-3" />{t}</button>
          ))}
        </div>
      )}

      {/* Notes grid */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : notes.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <FileText className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No notes found</p>
          <p className="text-sm mt-1">Create your first note to get started</p>
          <button onClick={() => setShowModal(true)} className="btn-primary mt-4">
            <Plus className="w-4 h-4" /> Create note
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {notes.map(note => (
            <Link
              key={note._id} to={`/notes/${note._id}`}
              className={`card p-4 hover:shadow-md transition-shadow ${COLOR_MAP[note.color] || 'bg-white'}`}
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-semibold text-gray-900 text-sm leading-tight line-clamp-2">{note.title}</h3>
                {note.isPinned && <Pin className="w-3 h-3 text-amber-500 flex-shrink-0 ml-2" />}
              </div>
              {note.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-3">
                  {note.tags.slice(0, 3).map(t => (
                    <span key={t} className="badge-gray text-xs">{t}</span>
                  ))}
                </div>
              )}
              <p className="text-xs text-gray-400 mt-auto">
                {format(new Date(note.updatedAt), 'MMM d, yyyy')}
              </p>
            </Link>
          ))}
        </div>
      )}

      {/* Create modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="card p-6 w-full max-w-sm">
            <h2 className="font-bold text-gray-900 mb-4">New note</h2>
            <form onSubmit={createNote} className="space-y-4">
              <input
                type="text" className="input" placeholder="Note title…" autoFocus
                value={newTitle} onChange={e => setNewTitle(e.target.value)} required
              />
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary" disabled={creating}>
                  {creating ? 'Creating…' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
