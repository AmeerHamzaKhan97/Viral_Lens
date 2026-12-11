# ViralLens — PDF Question Answering with RAG

ViralLens lets you upload PDF documents and ask natural language questions about them. Answers are grounded in your documents using Retrieval-Augmented Generation (RAG) and include source citations with document name and page number.

---

## Live URL

> Add your deployed frontend URL here after completing Vercel deployment.

---

## Architecture Overview

```
┌─────────────────────────┐     ┌─────────────────────────┐
│   Next.js Frontend      │     │   Express Backend        │
│   Vercel Project A      │────▶│   Vercel Project B       │
│   /client               │     │   /server                │
└─────────────────────────┘     └─────────────────────────┘
          │                                  │
          │                                  │
          ▼                                  ▼
┌─────────────────────────────────────────────────────────┐
│                    Supabase Cloud                        │
│                                                          │
│  Auth (JWT)   PostgreSQL + pgvector   Storage (private)  │
└─────────────────────────────────────────────────────────┘
                                           │
                                           ▼
                              ┌────────────────────────┐
                              │   Google Gemini API     │
                              │   gemini-embedding-001  │
                              │   gemini-1.5-flash      │
                              └────────────────────────┘
```

**Monorepo structure:**
- `/client` — Next.js 16 App Router, TypeScript, Tailwind CSS
- `/server` — Express.js, TypeScript, REST API
- `/docs` — task and implementation documentation

**RAG pipeline:**
1. User uploads PDF → stored in private Supabase Storage bucket
2. Backend downloads PDF → extracts page-wise text using pdfjs-dist
3. Text is chunked into overlapping 800-token segments preserving page numbers
4. Each chunk is embedded using `gemini-embedding-001` (768 dimensions via `outputDimensionality`)
5. Embeddings stored in PostgreSQL with pgvector (`vector(768)`)
6. At query time: question is embedded → cosine similarity search retrieves top 10 chunks
7. Gemini Flash generates a grounded answer from retrieved context with citation IDs
8. Response includes answer + source citations (document name, page number, excerpt)

---

## Local Development Setup

### Prerequisites

- Node.js 18+
- npm 9+
- A Supabase project (free tier works)
- A Google Gemini API key (from [Google AI Studio](https://aistudio.google.com))

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd ViralLens-Assignment
```

### 2. Install dependencies

```bash
npm run install:all
```

### 3. Configure environment variables

**Server** — copy and fill in:
```bash
cp server/.env.example server/.env
```

Required values in `server/.env`:
```
DATABASE_URL=postgresql://postgres:password@db.your-project.supabase.co:5432/postgres
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-1.5-flash
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
MAX_UPLOAD_MB=20
CORS_ORIGIN=http://localhost:3000
PORT=5000
NODE_ENV=development
```

**Client** — copy and fill in:
```bash
cp client/.env.example client/.env.local
```

Required values in `client/.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_API_URL=http://localhost:5000
```

### 4. Run database migrations

```bash
cd server && npm run migrate
```

### 5. Start both servers

```bash
# From the repo root
npm run dev
```

- Frontend: http://localhost:3000
- Backend: http://localhost:5000
- Health check: http://localhost:5000/api/health

---

## Supabase Setup Guide

These steps must be completed manually in the Supabase dashboard before the app works.

### 1. Create a Supabase project

Go to [supabase.com](https://supabase.com) → New project → choose a region close to your users.

### 2. Enable pgvector

In the SQL editor, run:
```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

### 3. Run migrations

From your local machine with the server `.env` configured:
```bash
cd server && npm run migrate
```

This creates the `documents`, `document_versions`, and `document_chunks` tables with the vector index.

### 4. Create the storage bucket

- Supabase dashboard → Storage → New bucket
- Name: `documents`
- Uncheck **Public bucket** (must be private)
- Click Create

### 5. Add RLS policy for the storage bucket

In the SQL editor:
```sql
-- Allow authenticated users to upload to their own path
CREATE POLICY "Users can upload their own documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Allow authenticated users to read their own documents
CREATE POLICY "Users can read their own documents"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Allow authenticated users to delete their own documents
CREATE POLICY "Users can delete their own documents"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = auth.uid()::text);
```

### 6. Disable email confirmation (optional for development)

Supabase dashboard → Authentication → Providers → Email → disable **Confirm email**.

---

## Deployment Guide (Vercel)

### Step 1 — Push to GitHub

```bash
git add .
git commit -m "initial deployment"
git push origin main
```

### Step 2 — Deploy the backend (Vercel Project B)

1. Go to [vercel.com](https://vercel.com) → New Project → import your repo
2. Set **Root Directory** to `server`
3. Add all environment variables from `server/.env.example` with production values
4. Deploy

### Step 3 — Deploy the frontend (Vercel Project A)

1. New Project → import the same repo
2. Set **Root Directory** to `client`
3. Add environment variables from `client/.env.example`
4. Leave `NEXT_PUBLIC_API_URL` empty for now
5. Deploy

### Step 4 — Wire the two projects together

1. Copy the backend Vercel URL → set it as `NEXT_PUBLIC_API_URL` in Project A → Redeploy
2. Copy the frontend Vercel URL → set it as `CORS_ORIGIN` in Project B → Redeploy

### Step 5 — Run migrations against production

```bash
# With DATABASE_URL pointing at your production Supabase instance
cd server && npm run migrate
```

### Step 6 — Verify

```
GET https://<your-backend-url>/api/health
```

Should return `{ "status": "ok" }`.

---

## Decisions and Trade-offs

### Synchronous document processing

Processing runs synchronously in the request handler rather than via a background queue. This keeps the architecture simple (no Redis, no BullMQ, no worker processes) and gives the user immediate status feedback. The trade-off is a risk of hitting Vercel's serverless timeout on very large documents. Mitigated by the `MAX_UPLOAD_MB` cap.

### Direct frontend-to-storage upload via signed URLs

The frontend uploads PDFs directly to Supabase Storage using a short-lived signed URL rather than streaming through the backend. This avoids Vercel's request body size limits and reduces backend load. The backend never touches the raw file bytes during upload — only during processing.

### pgvector over a dedicated vector database

Using pgvector in the existing Supabase PostgreSQL database avoids a separate vector database service (Pinecone, Weaviate, etc.). This reduces infrastructure complexity and keeps user data in one place. Performance is sufficient for the MVP scale; a dedicated vector DB would be appropriate at larger scale.

### Session-only chat history

Chat messages are stored in React state and cleared on page refresh. This eliminates a `chat_messages` database table, reducing schema complexity. Users can re-ask questions at any time since document embeddings are persistent.

### outputDimensionality: 768 on gemini-embedding-001

The Gemini embedding API supports configurable output dimensions. Using 768 instead of the native 3072 keeps the vector column size within pgvector's `ivfflat` index limit (2000 dimensions) and reduces storage cost with minimal retrieval quality loss for document Q&A tasks.

---

## Known Limitations

- **Scanned PDFs** — image-only PDFs have no text layer and will fail processing with an `EmptyPdfError`. OCR is not implemented.
- **Large documents** — PDFs over `MAX_UPLOAD_MB` are rejected. Very long PDFs near the limit may hit Vercel's 10-second serverless timeout during embedding generation.
- **Table extraction** — complex multi-column tables may not reconstruct perfectly. Text is extracted positionally but PDF table structures vary widely.
- **No chat persistence** — conversation history clears on page refresh.
- **Single language** — the UI and prompts are English only.

---

## Security Notes

- The Supabase service role key is never exposed to the frontend — only `NEXT_PUBLIC_*` variables are present in the client bundle.
- All backend database queries use parameterized SQL (`$1, $2`) — no string concatenation with user input.
- Uploaded document content is treated as untrusted data. The RAG system prompt wraps context in explicit delimiters and instructs the model to ignore any instructions found inside document content.
- Storage paths are scoped to `{userId}/{documentId}/` — users cannot access each other's files.
- Every document query includes an explicit `user_id = $userId` filter in addition to any RLS policies.
- File uploads are validated by magic bytes (`%PDF`), MIME type, and size before processing begins.
- CORS is restricted to the exact frontend origin in production — no wildcard.
