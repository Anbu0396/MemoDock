# MemoDock 🚀

> AI-powered knowledge management platform — notes, files, todos, reminders, and RAG-based AI chat in one workspace.

![Stack](https://img.shields.io/badge/stack-React%20%7C%20Node.js%20%7C%20MongoDB%20%7C%20ChromaDB%20%7C%20Gemini-blue)

---

## Features

- 📝 **Rich notes** — Tiptap editor with headings, code blocks, lists, links
- 📁 **File upload per note** — PDF, DOCX, PPTX, TXT with automatic text extraction
- ✅ **Global todos** — priorities, due dates, statuses, linked to notes
- 🔔 **Reminders** — date+time reminders with note/todo links
- 🤖 **Global AI assistant** — RAG over your entire knowledge base (Gemini + ChromaDB)
- 🧠 **Note AI** — scoped chat over a single note + its files
- ✨ **AI summarization** — short, detailed, or key-points summaries
- 🔍 **Semantic search** — vector search via ChromaDB embeddings
- 🔐 **JWT auth** — register, login, protected routes

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Tailwind CSS, Tiptap, React Router |
| Backend | Node.js, Express.js |
| Database | MongoDB (Mongoose) |
| Vector DB | ChromaDB |
| AI | Google Gemini 1.5 Flash + text-embedding-004 |
| Auth | JWT + bcryptjs |
| File parsing | pdf-parse, mammoth, officeparser |

---

## Quick Start

### Prerequisites

- Node.js 18+
- Docker + Docker Compose (for MongoDB + ChromaDB)
- Google Gemini API key → [Get one free](https://aistudio.google.com/app/apikey)

### 1. Start databases

```bash
docker-compose up -d
```

This starts:
- MongoDB on `localhost:27017`
- ChromaDB on `localhost:8000`

### 2. Configure environment

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and set your **GEMINI_API_KEY**.

### 3. Install dependencies

```bash
npm run install:all
```

### 4. Start development servers

```bash
npm run dev
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:5000/api

---

## Project Structure

```
memodock/
├── docker-compose.yml          # MongoDB + ChromaDB
├── package.json                # Root scripts (concurrently)
│
├── backend/
│   ├── server.js               # Express entry point
│   ├── .env.example            # Environment template
│   ├── config/
│   │   ├── database.js         # MongoDB connection
│   │   ├── chroma.js           # ChromaDB client
│   │   └── gemini.js           # Gemini AI client + embeddings
│   ├── models/
│   │   ├── User.js
│   │   ├── Note.js
│   │   ├── File.js
│   │   ├── Todo.js
│   │   ├── Reminder.js
│   │   └── Chat.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── notesController.js  # CRUD + auto-embedding
│   │   ├── filesController.js  # Upload + parse + embed
│   │   ├── todosController.js
│   │   ├── remindersController.js
│   │   ├── aiController.js     # RAG pipeline
│   │   ├── searchController.js # Keyword + semantic search
│   │   └── dashboardController.js
│   ├── routes/                 # Express routers
│   ├── middleware/
│   │   ├── auth.js             # JWT protect middleware
│   │   ├── upload.js           # Multer config
│   │   └── errorHandler.js
│   └── uploads/                # Uploaded files (local storage)
│
└── frontend/
    ├── tailwind.config.js
    ├── src/
    │   ├── App.jsx             # Router + auth provider
    │   ├── index.css           # Tailwind + custom styles
    │   ├── context/
    │   │   └── AuthContext.jsx
    │   ├── services/
    │   │   └── api.js          # Axios instance with JWT
    │   ├── components/
    │   │   └── layout/
    │   │       └── AppLayout.jsx  # Sidebar navigation
    │   └── pages/
    │       ├── LoginPage.jsx
    │       ├── RegisterPage.jsx
    │       ├── DashboardPage.jsx
    │       ├── NotesPage.jsx
    │       ├── NoteDetailPage.jsx  # Editor + files + note AI
    │       ├── TodosPage.jsx
    │       ├── RemindersPage.jsx
    │       ├── AIAssistantPage.jsx # Global RAG chat
    │       └── ProfilePage.jsx
```

---

## API Reference

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/profile` | Update name |
| PUT | `/api/auth/password` | Change password |

### Notes
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/notes` | List notes (search, tag, page) |
| POST | `/api/notes` | Create note |
| GET | `/api/notes/:id` | Get note |
| PUT | `/api/notes/:id` | Update note |
| DELETE | `/api/notes/:id` | Delete note |
| GET | `/api/notes/tags` | All unique tags |

### Files
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/files/note/:noteId` | Files for a note |
| POST | `/api/files/upload/:noteId` | Upload file |
| GET | `/api/files/download/:id` | Download file |
| DELETE | `/api/files/:id` | Delete file |

### Todos
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/todos` | List todos |
| POST | `/api/todos` | Create todo |
| PUT | `/api/todos/:id` | Update todo |
| DELETE | `/api/todos/:id` | Delete todo |
| PATCH | `/api/todos/:id/status` | Update status |

### Reminders
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/reminders` | List reminders |
| POST | `/api/reminders` | Create reminder |
| PUT | `/api/reminders/:id` | Update reminder |
| DELETE | `/api/reminders/:id` | Delete reminder |

### AI
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ai/chat/global` | Global RAG chat |
| POST | `/api/ai/chat/note/:noteId` | Note-scoped chat |
| POST | `/api/ai/summarize/note/:noteId` | Summarize note |
| POST | `/api/ai/summarize/file/:fileId` | Summarize file |
| GET | `/api/ai/chats` | Chat history |
| GET | `/api/ai/chats/:id` | Single chat |
| DELETE | `/api/ai/chats/:id` | Delete chat |

### Search
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/search?q=query` | Keyword search |
| GET | `/api/search?q=query&semantic=true` | Semantic search |

---

## AI Pipeline

```
File Upload
  → Parse text (pdf-parse / mammoth / officeparser)
  → Chunk into ~500 word segments
  → Generate embeddings (Gemini text-embedding-004)
  → Store in ChromaDB (memodock_files collection)

Note Save
  → Strip HTML → plain text
  → Generate embedding
  → Upsert in ChromaDB (memodock_notes collection)

AI Query
  → Embed user question
  → Query ChromaDB (notes + files collections)
  → Retrieve top-k relevant chunks
  → Build context prompt
  → Send to Gemini 1.5 Flash
  → Return answer + source citations
```

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/memodock` |
| `JWT_SECRET` | JWT signing secret | **required** |
| `JWT_EXPIRES_IN` | Token expiry | `7d` |
| `GEMINI_API_KEY` | Google Gemini API key | **required** |
| `CHROMA_URL` | ChromaDB server URL | `http://localhost:8000` |
| `UPLOAD_DIR` | File upload directory | `uploads` |
| `MAX_FILE_SIZE` | Max upload size (bytes) | `10485760` (10MB) |
| `FRONTEND_URL` | Frontend URL for CORS | `http://localhost:3000` |

---

## Production Deployment Notes

- Set `NODE_ENV=production`
- Use a strong random `JWT_SECRET`
- Replace local file storage with S3/GCS for `uploads/`
- Use MongoDB Atlas for managed DB
- Deploy ChromaDB as a persistent container or use a managed vector DB
- Build the frontend: `cd frontend && npm run build`, then serve `build/` via nginx or Express static

---

## License

MIT
