import React, { useState, useRef, useEffect } from 'react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { Bot, Send, Loader2, Plus, Trash2, Search, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const SUGGESTIONS = [
  'Summarize all my notes',
  'What are my pending tasks?',
  'Find notes about databases',
  'What reminders do I have this week?',
  'What files have I uploaded?',
];

export default function AIAssistantPage() {
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingChats, setLoadingChats] = useState(true);
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const chatEndRef = useRef();

  useEffect(() => {
    api.get('/ai/chats?scope=global')
      .then(r => setChats(r.data.chats))
      .finally(() => setLoadingChats(false));
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadChat = async (chatId) => {
    setActiveChatId(chatId);
    const { data } = await api.get(`/ai/chats/${chatId}`);
    setMessages(data.chat.messages);
  };

  const startNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
  };

  const sendMessage = async (text) => {
    const msg = text || input.trim();
    if (!msg) return;
    setInput('');
    setMessages(m => [...m, { role: 'user', content: msg }]);
    setLoading(true);
    try {
      const { data } = await api.post('/ai/chat/global', { message: msg, chatId: activeChatId });
      if (!activeChatId) {
        setActiveChatId(data.chatId);
        setChats(c => [{ _id: data.chatId, title: msg.slice(0, 50), updatedAt: new Date() }, ...c]);
      }
      setMessages(m => [...m, { role: 'assistant', content: data.reply, sources: data.sources }]);
    } catch (err) {
      toast.error(err.response?.data?.error || 'AI error');
      setMessages(m => [...m, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }]);
    } finally { setLoading(false); }
  };

  const deleteChat = async (chatId, e) => {
    e.stopPropagation();
    await api.delete(`/ai/chats/${chatId}`);
    setChats(c => c.filter(x => x._id !== chatId));
    if (activeChatId === chatId) startNewChat();
    toast.success('Chat deleted');
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const msg = `Search my knowledge base for: "${searchQuery}"`;
    setSearchMode(false);
    setSearchQuery('');
    await sendMessage(msg);
  };

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <div className="w-56 flex flex-col border-r border-gray-100 bg-white flex-shrink-0">
        <div className="p-3 border-b border-gray-100">
          <button onClick={startNewChat} className="btn-primary w-full justify-center text-sm">
            <Plus className="w-4 h-4" /> New chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {loadingChats ? (
            <div className="flex justify-center py-4">
              <div className="w-4 h-4 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : chats.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">No conversations yet</p>
          ) : (
            <ul className="space-y-1">
              {chats.map(c => (
                <li key={c._id}>
                  <button
                    onClick={() => loadChat(c._id)}
                    className={`w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors group ${
                      activeChatId === c._id ? 'bg-primary-50 text-primary-700' : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    <span className="truncate">{c.title || 'Conversation'}</span>
                    <button
                      onClick={(e) => deleteChat(c._id, e)}
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-500"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Main chat */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 bg-white border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary-600" />
            <span className="font-semibold text-gray-900">AI Assistant</span>
            <span className="badge-blue">Global</span>
          </div>
          <button
            onClick={() => setSearchMode(s => !s)}
            className={`btn-secondary text-sm ${searchMode ? 'bg-primary-50 border-primary-200' : ''}`}
          >
            <Search className="w-4 h-4" /> Semantic search
          </button>
        </div>

        {/* Search bar */}
        {searchMode && (
          <div className="px-5 py-3 bg-primary-50 border-b border-primary-100">
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text" className="input flex-1 text-sm"
                placeholder="Search your knowledge base semantically…"
                value={searchQuery} onChange={e => setSearchQuery(e.target.value)} autoFocus
              />
              <button type="submit" className="btn-primary text-sm">Search</button>
            </form>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-16 h-16 bg-primary-50 rounded-2xl flex items-center justify-center mb-4">
                <Bot className="w-8 h-8 text-primary-600" />
              </div>
              <h2 className="text-lg font-bold text-gray-900 mb-1">MemoDock AI</h2>
              <p className="text-gray-500 text-sm mb-6 max-w-sm">
                Ask me anything about your notes, files, and tasks. I search your entire knowledge base to find answers.
              </p>
              <div className="flex flex-wrap gap-2 justify-center max-w-lg">
                {SUGGESTIONS.map(s => (
                  <button key={s} onClick={() => sendMessage(s)}
                    className="btn-secondary text-sm py-1.5 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-primary-500" /> {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center mr-2 flex-shrink-0 mt-1">
                  <Bot className="w-4 h-4 text-primary-600" />
                </div>
              )}
              <div className={`max-w-[72%] ${m.role === 'user' ? '' : ''}`}>
                <div className={`rounded-2xl px-4 py-3 text-sm ${
                  m.role === 'user'
                    ? 'bg-primary-600 text-white rounded-br-sm'
                    : 'bg-white border border-gray-100 shadow-sm text-gray-900 rounded-bl-sm'
                }`}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}
                    className={`prose prose-sm max-w-none ${m.role === 'user' ? 'prose-invert' : ''}`}>
                    {m.content}
                  </ReactMarkdown>
                </div>
                {m.sources?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.sources.map((s, j) => (
                      <span key={j} className="badge-gray text-xs">
                        {s.type === 'note' ? '📄' : '📎'} {s.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center mr-2 flex-shrink-0">
                <Bot className="w-4 h-4 text-primary-600" />
              </div>
              <div className="bg-white border border-gray-100 shadow-sm rounded-2xl rounded-bl-sm px-4 py-3">
                <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input */}
        <div className="px-5 py-4 bg-white border-t border-gray-100">
          <div className="flex gap-3 max-w-3xl mx-auto">
            <input
              type="text" className="input flex-1"
              placeholder="Ask about your notes, files, or tasks…"
              value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
              disabled={loading}
            />
            <button onClick={() => sendMessage()} className="btn-primary" disabled={loading || !input.trim()}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
