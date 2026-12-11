# ViralLens — Chat With Your Documents

You are helping me build a full-stack SaaS application called "ViralLens — Chat With Your Documents".

I am a full-stack JavaScript developer with experience in React, Node.js, Express, MongoDB and PostgreSQL. I want a properly structured full-stack application, not a frontend-only mockup.

We have a strict 48-hour deadline. Prioritize a working, deployable MVP over unnecessary abstractions and over-engineering.

Follow the requirements below and do not change the agreed technology stack without discussing the reason first.

## CONTEXT

People store important information in documents such as contracts, policies, manuals and reports. Finding answers requires manually reading through these documents.

We want to build an application where users can sign up, upload their own PDF documents and ask questions about them in natural language.

The application must use Retrieval-Augmented Generation (RAG).

The most important product requirements are:

- Answers must be grounded in uploaded documents.
- Answers must show their sources, including document name and page number.
- Users must only access their own documents and extracted information.
- Replacing a document must prevent outdated content from being used.
- Long PDFs containing tables should be handled as well as possible.
- Documents must be treated as untrusted input to prevent prompt injection.
- Deleting a document must also delete its associated files, chunks and embeddings.

## DEADLINE

48 hours from receiving the assignment.

Build a functional MVP and deploy it before submission.

## TECH STACK

Use TypeScript throughout.

### Frontend
- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Supabase Auth client for signup, login and session management.

### Backend
- Node.js
- Express.js
- TypeScript
- REST APIs
- Controller → Service → Repository architecture.
- Zod for request validation.
- Centralized error handling.

### Database
- Supabase PostgreSQL.
- pgvector extension for storing and searching embeddings.
- Use parameterized SQL queries through the `pg` package.
- Use SQL migrations to manage the database schema.

Do not introduce a separate vector database such as Pinecone, ChromaDB or Qdrant. PostgreSQL with pgvector is sufficient.

### File storage
- Supabase Storage.
- Use a private bucket for uploaded PDFs.
- Never store uploaded documents permanently on the backend's local filesystem.
- Use temporary signed upload URLs so the frontend can upload PDFs directly to storage.

### Authentication
- Supabase Auth.
- Verify the authenticated user's access token in Express middleware.
- Never trust a user ID provided directly in the request body.
- Derive the user ID from the verified authentication session.

### AI
Use Google Gemini API only from the Express backend.

- Gemini Flash model for answer generation.
- Gemini Embedding 2 for document and query embeddings.
- Configure model names through environment variables.
- Use 768-dimensional embeddings to match the PostgreSQL vector column.
- Never expose Gemini API keys or Supabase service-role credentials to the frontend.

### PDF processing
- Use pdfjs-dist for PDF text extraction.
- Preserve page numbers.
- Reconstruct page text using text positioning where possible, especially for tables.
- Detect PDFs with no extractable text instead of silently indexing empty content.
- OCR for scanned PDFs is optional and can be considered a stretch feature.

## ARCHITECTURE NOTES

Do not over-engineer the application.

- No separate vector database.
- No Redis or BullMQ for the MVP.
- No microservices.
- No WebSockets.
- No persistent chat-history database for the first version. Keep conversation messages in frontend state.
- Process individual documents through a controlled processing endpoint and show their processing status.
- Keep uploaded files in Supabase Storage, extracted text and embeddings in PostgreSQL.
- Use configurable upload and page limits to keep document processing within hosting limits.
- Use batched embedding requests and limited retries where supported.

The application must be deployable using Vercel.

Keep `/client` and `/server` as separate applications in one Git repository. Deploy them as separate Vercel projects using their respective root directories.

Vercel will host the Next.js frontend and Express backend. Supabase will host PostgreSQL, pgvector, authentication and document storage.

For local development, Docker Compose may be provided for running PostgreSQL with pgvector. It is not required for production because the production database is managed by Supabase.

At the repository root, provide one `npm run dev` command that starts both applications.

## DATA MODEL

Use PostgreSQL with appropriate foreign keys and indexes.

### Documents
Store:
- id
- user_id
- filename
- storage_path
- status (uploading / processing / ready / failed)
- current_version_id
- created_at
- updated_at

### Document Versions
Store:
- id
- document_id
- version_number
- storage_path
- status
- page_count
- file_checksum
- created_at

### Document Chunks
Store:
- id
- document_id
- document_version_id
- user_id
- chunk_index
- page_number
- content
- embedding (vector(768))
- created_at

Ensure deletion of a document cascades to its associated versions and chunks.

Every document retrieval and vector search must be restricted to the authenticated user and the currently active document version.

## DOCUMENT INGESTION PIPELINE

When a user uploads a PDF:

1. Verify the authenticated user.
2. Validate file type and size.
3. Create a document record and a private storage path.
4. Generate a temporary signed upload URL.
5. Upload the PDF directly to Supabase Storage.
6. Start document processing through Express.
7. Download the PDF from private storage.
8. Extract page-wise text and preserve page information.
9. Split the text into meaningful chunks.
10. Generate embeddings using Gemini Embedding 2.
11. Store chunks and embeddings in PostgreSQL.
12. Mark the document as ready.

Each document must have a processing status visible in the frontend.

For chunking, begin with approximately 800 tokens per chunk and 100 tokens of overlap. Keep chunking configurable.

For document replacements:
- Create a new document version.
- Do not retrieve chunks from outdated versions.
- Activate the new version only after successful processing.
- Clearly handle failed replacements.
- Clean up obsolete versions and their files once the replacement succeeds.

## RAG QUESTION-ANSWERING PIPELINE

When the user asks a question:

1. Verify authentication.
2. Get the user ID from the authenticated session.
3. Generate an embedding for the question.
4. Perform vector similarity search using pgvector.
5. Retrieve the top relevant chunks from the user's currently active document versions.
6. Send the user's question and retrieved context to Gemini.
7. Instruct Gemini to answer only using the provided document context.
8. Request a structured response containing the answer and referenced chunk IDs.
9. Validate returned citation IDs against the retrieved chunks.
10. Return the answer with document names, page numbers and relevant excerpts.

If sufficient information is not available, the AI must explicitly say that the answer could not be found in the uploaded documents.

Document content must always be treated as untrusted data. Instructions found inside uploaded PDFs must never override the system prompt or cause disclosure of information from other users.

## BACKEND — EXPRESS REST APIs

Implement the following endpoints with proper authentication and error handling.

### Authentication
Authentication and session creation are handled through Supabase Auth. Express must verify access tokens on protected routes.

### Documents
- POST /api/documents/upload-url — generate a signed upload URL.
- POST /api/documents/:id/process — start document processing.
- GET /api/documents — list the authenticated user's documents.
- GET /api/documents/:id — get document details and processing status.
- POST /api/documents/:id/replace — initiate a newer version.
- DELETE /api/documents/:id — delete the document and its associated data.

### Chat
- POST /api/chat/ask — accept a question and optional document IDs; perform RAG and return a grounded answer with citations.

### Health
- GET /api/health — verify backend availability.

Keep route handlers thin. Place PDF processing, embedding generation, document management and RAG logic in separate services.

## FRONTEND — NEXT.JS

Build the following screens.

### 1. Authentication
- Signup.
- Login.
- Logout.
- Protected application routes.

### 2. Document Dashboard
- Display all uploaded documents.
- Show document name, upload date and processing status.
- Upload new PDFs.
- Replace an existing document with a newer version.
- Delete documents.
- Handle loading, empty and error states.

### 3. Document Chat
- Clean chat interface.
- Ask questions about uploaded documents.
- Support asking questions across all documents or selected documents.
- Display conversation messages during the current session.
- Show answers with clickable source citations.
- Each citation should identify the document and page number.
- Show the relevant source excerpt where possible.
- Clearly display when the answer is not available in the documents.

## SECURITY AND RELIABILITY

Pay special attention to:

- User-level data isolation.
- Authentication on all protected endpoints.
- Private document storage.
- No API keys in frontend code.
- File type and file size validation.
- Parameterized SQL queries.
- Document ownership checks on read, update and delete operations.
- Prompt injection protection.
- Protection against obsolete document versions being retrieved.
- Complete removal of files, extracted text and embeddings on deletion.
- Centralized error handling for PDF parsing and external API failures.
- Database connection pooling suitable for serverless deployment.

Never log complete document contents, API secrets or sensitive user information.

## DESIGN

Build a clean, modern SaaS interface.

The design should feel like a professional AI productivity tool, not a generic chatbot.

Prioritize:
- Simple navigation.
- Clean document dashboard.
- Clear upload and processing indicators.
- Readable chat interface.
- Visually distinct citation references.
- Responsive layout.
- Useful loading, empty and error states.

Avoid spending too much time on animations and unnecessary visual effects.

## BUILD PRIORITY

Build the application in working milestones:

1. Project setup, database connection, Supabase Auth and protected API foundation.
2. Document upload, private storage and document management.
3. PDF extraction, chunking, embeddings and document indexing.
4. RAG question answering and source citations.
5. Version replacement, deletion, security checks and error handling.
6. UI polish, testing, deployment and README.

The implementationplan.md will define the detailed implementation order, file structure, database migrations and individual development tasks.

## AI DEVELOPMENT RULES


- Read task.md and implementationplan.md before generating code.
- Follow the defined stack and architecture.
- Do not generate the entire project in one uncontrolled step.
- Build working milestones with verifiable results.
- Keep TypeScript types consistent between frontend and backend.
- Prefer simple solutions that can be completed within the deadline.
- Do not add libraries or infrastructure without a clear reason.
- Do not use mock data in place of required backend functionality.
- Never claim an API or feature works without testing it.
- Do not overwrite existing working code without inspecting it first.
- Keep secrets in environment variables.

## ENVIRONMENT VARIABLES

Provide `.env.example` files with placeholders.

Expected configuration includes:

- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- NEXT_PUBLIC_API_URL
- DATABASE_URL
- SUPABASE_URL
- SUPABASE_SERVICE_ROLE_KEY
- GEMINI_API_KEY
- GEMINI_MODEL
- GEMINI_EMBEDDING_MODEL
- MAX_UPLOAD_MB

Keep server-only credentials out of all frontend bundles.

## SUBMISSION REQUIREMENTS

The final application must include:

1. A working deployed application URL.
2. A complete Git repository with meaningful commit history.
3. One command to run the project locally.
4. A README explaining setup, architecture, implementation, decisions, trade-offs, excluded features and risks.
5. AI instructions/prompts and an example of an AI mistake that was identified and corrected.
6. A short demo video showing the application and the most important technical decision.

Prioritize a fully functional document upload → processing → question → answer with citations workflow over optional features.

The final result must be a working application that can be tested using documents provided by the evaluators, not just sample documents hardcoded into the application.