import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link2 from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import CodeBlock from '@tiptap/extension-code-block';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Trash2, Pin, Upload, FileText, Download, X,
  Bot, Send, Loader2, Bold, Italic, Code, List, ListOrdered,
  Heading1, Heading2, Paperclip, Sparkles,
} from 'lucide-react';
import { format } from 'date-fns';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function NoteDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [note, setNote] = useState(null);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatId, setChatId] = useState(null);
  const [summarizing, setSummarizing] = useState(false);
  const fileInputRef = useRef();
  const chatEndRef = useRef();
  const saveTimeout = useRef();

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      CodeBlock,
      Link2.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: 'Start writing…' }),
    ],
    onUpdate: ({ editor }) => {
      clearTimeout(saveTimeout.current);
      saveTimeout.current = setTimeout(() => autoSave(editor.getHTML()), 1500);
    },
  });

  const autoSave = useCallback(async (content) => {
    if (!id) return;
    setSaving(true);
    try {
      await api.put(`/notes/${id}`, {
        title: document.getElementById('note-title')?.value || title,
        content,
        tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      });
    } finally {
      setSaving(false);
    }
  }, [id, title, tags]);

  useEffect(() => {
    Promise.all([
      api.get(`/notes/${id}`),
      api.get(`/files/note/${id}`),
    ]).then(([noteRes, fileRes]) => {
      const n = noteRes.data.note;
      setNote(n);
      setTitle(n.title);
      setTags(n.tags?.join(', ') || '');
      editor?.commands.setContent(n.content || '');
      setFiles(fileRes.data.files);
    }).finally(() => setLoading(false));
  }, [id, editor]);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatMessages]);

  const saveNote = async () => {
    setSaving(true);
    try {
      await api.put(`/notes/${id}`, {
        title,
        content: editor?.getHTML() || '',
        tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      });
      toast.success('Saved');
    } catch { toast.error('Save failed'); }
    finally { setSaving(false); }
  };

  const deleteNote = async () => {
    if (!window.confirm('Delete this note and all attached files?')) return;
    await api.delete(`/notes/${id}`);
    toast.success('Note deleted');
    navigate('/notes');
  };

  const uploadFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    try {
      const { data } = await api.post(`/files/upload/${id}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFiles(f => [data.file, ...f]);
      toast.success('File uploaded — processing in background…');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Upload failed');
    }
    e.target.value = '';
  };

  const deleteFile = async (fileId) => {
    await api.delete(`/files/${fileId}`);
    setFiles(f => f.filter(x => x._id !== fileId));
    toast.success('File deleted');
  };

  const sendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput;
    setChatInput('');
    setChatMessages(m => [...m, { role: 'user', content: msg }]);
    setChatLoading(true);
    try {
      const { data } = await api.post(`/ai/chat/note/${id}`, { message: msg, chatId });
      setChatId(data.chatId);
      setChatMessages(m => [...m, { role: 'assistant', content: data.reply, sources: data.sources }]);
    } catch { toast.error('AI error'); }
    finally { setChatLoading(false); }
  };

  const summarize = async (type) => {
    setSummarizing(true);
    try {
      const { data } = await api.post(`/ai/summarize/note/${id}`, { type });
      setChatMessages(m => [...m, { role: 'assistant', content: `**Summary (${type}):**\n\n${data.summary}` }]);
      setAiOpen(true);
    } catch { toast.error('Summarization failed'); }
    finally { setSummarizing(false); }
  };

  if (loading) return (
    <div className="flex justify-center py-20">
      <div className="w-6 h-6 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="flex h-full">
      {/* Main editor area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center gap-2 px-4 py-3 bg-white border-b border-gray-100 flex-wrap">
          <Link to="/notes" className="btn-ghost py-1.5 px-2">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="h-4 w-px bg-gray-200" />
          {editor && (
            <>
              <button onClick={() => editor.chain().focus().toggleBold().run()}
                className={`btn-ghost py-1.5 px-2 ${editor.isActive('bold') ? 'bg-gray-100' : ''}`}>
                <Bold className="w-4 h-4" />
              </button>
              <button onClick={() => editor.chain().focus().toggleItalic().run()}
                className={`btn-ghost py-1.5 px-2 ${editor.isActive('italic') ? 'bg-gray-100' : ''}`}>
                <Italic className="w-4 h-4" />
              </button>
              <button onClick={() => editor.chain().focus().toggleCode().run()}
                className={`btn-ghost py-1.5 px-2 ${editor.isActive('code') ? 'bg-gray-100' : ''}`}>
                <Code className="w-4 h-4" />
              </button>
              <button onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                className={`btn-ghost py-1.5 px-2 ${editor.isActive('heading', { level: 1 }) ? 'bg-gray-100' : ''}`}>
                <Heading1 className="w-4 h-4" />
              </button>
              <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                className={`btn-ghost py-1.5 px-2 ${editor.isActive('heading', { level: 2 }) ? 'bg-gray-100' : ''}`}>
                <Heading2 className="w-4 h-4" />
              </button>
              <button onClick={() => editor.chain().focus().toggleBulletList().run()}
                className={`btn-ghost py-1.5 px-2 ${editor.isActive('bulletList') ? 'bg-gray-100' : ''}`}>
                <List className="w-4 h-4" />
              </button>
              <button onClick={() => editor.chain().focus().toggleOrderedList().run()}
                className={`btn-ghost py-1.5 px-2 ${editor.isActive('orderedList') ? 'bg-gray-100' : ''}`}>
                <ListOrdered className="w-4 h-4" />
              </button>
            </>
          )}
          <div className="flex-1" />
          <span className="text-xs text-gray-400">{saving ? 'Saving…' : 'Auto-saved'}</span>
          <button onClick={saveNote} className="btn-secondary py-1.5 text-xs">Save</button>
          <button onClick={() => setAiOpen(o => !o)} className="btn-secondary py-1.5 text-xs">
            <Bot className="w-3 h-3" /> AI
          </button>
          <button onClick={deleteNote} className="btn-ghost py-1.5 px-2 text-red-500 hover:bg-red-50">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Note content */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-6 py-8">
            <input
              id="note-title"
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              onBlur={saveNote}
              className="w-full text-3xl font-bold text-gray-900 border-none outline-none bg-transparent mb-2 placeholder-gray-300"
              placeholder="Untitled"
            />
            <input
              type="text"
              value={tags}
              onChange={e => setTags(e.target.value)}
              onBlur={saveNote}
              className="w-full text-sm text-gray-400 border-none outline-none bg-transparent mb-6 placeholder-gray-300"
              placeholder="Tags (comma separated)"
            />
            <EditorContent editor={editor} className="prose prose-sm max-w-none" />
          </div>

          {/* Files section */}
          <div className="max-w-3xl mx-auto px-6 pb-8">
            <div className="border-t border-gray-100 pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-700 flex items-center gap-2">
                  <Paperclip className="w-4 h-4" /> Attached files ({files.length})
                </h3>
                <div>
                  <input type="file" ref={fileInputRef} className="hidden"
                    accept=".pdf,.docx,.pptx,.txt" onChange={uploadFile} />
                  <button onClick={() => fileInputRef.current?.click()} className="btn-secondary text-xs">
                    <Upload className="w-3 h-3" /> Upload
                  </button>
                </div>
              </div>

              {files.length === 0 ? (
                <p className="text-sm text-gray-400">No files attached. Upload PDF, DOCX, PPTX, or TXT.</p>
              ) : (
                <ul className="space-y-2">
                  {files.map(f => (
                    <li key={f._id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                      <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{f.originalName}</p>
                        <p className="text-xs text-gray-400">
                          {(f.size / 1024).toFixed(1)} KB · {f.isProcessed ? '✓ Processed' : '⏳ Processing…'}
                        </p>
                      </div>
                      <a href={`/api/files/download/${f._id}`} className="btn-ghost py-1 px-2 text-xs">
                        <Download className="w-3 h-3" />
                      </a>
                      <button onClick={() => deleteFile(f._id)} className="btn-ghost py-1 px-2 text-red-400 hover:bg-red-50">
                        <X className="w-3 h-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* Summarize buttons */}
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="text-xs text-gray-500 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Summarize:
                </span>
                {['short', 'detailed', 'keypoints'].map(t => (
                  <button key={t} onClick={() => summarize(t)} className="btn-secondary text-xs py-1"
                    disabled={summarizing}>
                    {summarizing ? '…' : t}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* AI sidebar */}
      {aiOpen && (
        <div className="w-80 flex flex-col border-l border-gray-100 bg-white flex-shrink-0">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-primary-600" />
              <span className="font-semibold text-sm">Note AI</span>
            </div>
            <button onClick={() => setAiOpen(false)} className="btn-ghost py-1 px-1">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {chatMessages.length === 0 && (
              <div className="text-center text-gray-400 py-8">
                <Bot className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-xs">Ask anything about this note and its files.</p>
              </div>
            )}
            {chatMessages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                  m.role === 'user' ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-900'
                }`}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]} className="prose prose-xs max-w-none">
                    {m.content}
                  </ReactMarkdown>
                  {m.sources?.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-gray-200">
                      <p className="text-xs text-gray-500 font-medium mb-1">Sources:</p>
                      {m.sources.map((s, j) => (
                        <p key={j} className="text-xs text-gray-400 truncate">· {s.title}</p>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex justify-start">
                <div className="bg-gray-100 rounded-xl px-3 py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={sendChat} className="p-3 border-t border-gray-100 flex gap-2">
            <input
              type="text" className="input flex-1 text-sm py-1.5"
              placeholder="Ask about this note…"
              value={chatInput} onChange={e => setChatInput(e.target.value)}
            />
            <button type="submit" className="btn-primary py-1.5 px-3" disabled={chatLoading}>
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
