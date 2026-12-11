# AGENTS.md — ViralLens Project Instructions

These instructions apply to every AI coding agent working on this repository, including Kiro, GitHub Copilot and other compatible agents.

The goal is to build a secure, maintainable and deployable MVP within a strict 48-hour deadline.

## 1. Read Project Documentation First

Before generating or modifying code, read:

1. `task.md` — product requirements, technology stack and architectural constraints.
2. `implementationplan.md` — implementation phases, database schema, project structure, APIs and development sequence.
3. Existing source code and configuration files, when available.

Treat these documents as the project source of truth.

- Do not invent requirements that are not documented.
- Do not replace the agreed technology stack.
- Do not introduce new infrastructure or major dependencies without explaining the need and obtaining approval.
- If documentation conflicts, identify the conflict instead of silently choosing an interpretation.
- Inspect existing code before creating or replacing files.

## 2. Technology Stack Restrictions

Use the following technologies:

### Frontend
- Next.js App Router
- TypeScript
- Tailwind CSS

### Backend
- Node.js
- Express.js
- TypeScript
- REST APIs

### Database and Storage
- Supabase PostgreSQL
- pgvector for vector similarity search
- Supabase Storage for private PDF files
- Supabase Auth for authentication

### AI
- Google Gemini API
- Gemini for text generation and embeddings.
- All AI API calls must originate from the backend.

Do not introduce:
- MongoDB
- Pinecone, ChromaDB or Qdrant
- Redis or BullMQ
- Microservices
- WebSockets

These are outside the agreed MVP architecture unless explicitly approved.

## 3. General Coding Standards

- Use TypeScript throughout the project.
- Prefer strict TypeScript typing.
- Avoid `any`; use proper interfaces, types and validation.
- Use async/await for asynchronous operations.
- Use meaningful variable, function, class and file names.
- Keep functions small and focused on one responsibility.
- Avoid unnecessary abstractions, duplicate code and over-engineering.
- Reuse existing utilities and patterns instead of creating alternatives.
- Keep frontend, backend, database and AI responsibilities separated.
- Do not put business logic directly inside route handlers or React components.
- Do not use mock data for features that are required to work with the real backend.

Do not generate excessive comments. Write self-explanatory code and document important architectural decisions.

## 4. Backend Architecture

Follow the architecture defined in `implementationplan.md`.

Prefer the following separation:

- Routes: Define API endpoints and attach middleware.
- Middleware: Authentication, validation and request handling.
- Controllers: Handle HTTP requests and responses.
- Services: Implement business logic and coordinate operations.
- Repositories: Handle database queries.
- Config: Manage environment variables and external service configuration.
- Utilities: Shared helper functions.

Keep controllers thin.

Database queries must not be scattered throughout controllers and route handlers.

Use centralized error handling and consistent API response formats.

Validate request bodies, query parameters and route parameters using Zod or the agreed validation library.

Never return internal stack traces, database credentials or sensitive implementation details to users.

## 5. Frontend Conventions

- Use reusable React components.
- Keep API calls inside a dedicated API/service layer.
- Avoid putting complex business logic inside page components.
- Handle loading, success, empty and error states.
- Show meaningful feedback for document uploads and processing.
- Use proper TypeScript types for API requests and responses.
- Protect authenticated application routes.
- Do not expose backend credentials in frontend environment variables.

Follow the existing design system and component patterns once established.

## 6. Security Rules

Security is a core product requirement, not an optional improvement.

### Authentication and Authorization
- Verify Supabase access tokens on every protected backend endpoint.
- Derive the authenticated user ID from the verified token.
- Never trust user IDs received from request bodies, URL parameters or client-side state.
- Verify document ownership before reading, replacing or deleting a document.
- Every document query and vector search must be restricted to the authenticated user's data.

### Database
- Use parameterized SQL queries.
- Never concatenate user-provided input into SQL statements.
- Keep Supabase secret/service-role credentials exclusively on the backend.
- Do not assume RLS alone provides protection when using privileged server-side database credentials.
- Include explicit user ownership filters in backend queries.
- Use database constraints and transactions where appropriate.

### File Storage
- Uploaded PDFs must be stored in a private Supabase Storage bucket.
- Never expose permanent public document URLs.
- Use short-lived signed upload/download URLs.
- Validate file size, MIME type and PDF content.
- Store files in user-specific storage paths.
- Never trust the filename supplied by the browser.

### Secrets
- Store all API keys, database passwords and service credentials in environment variables.
- Never hardcode secrets.
- Never commit `.env` files.
- Maintain `.env.example` with placeholder values only.
- Never print credentials in logs or error responses.

## 7. RAG and AI Safety Rules

The AI must answer questions using retrieved document content rather than unsupported assumptions.

- Generate embeddings through the backend.
- Store embeddings with their associated user, document, document version and page number.
- Retrieve only from the authenticated user's active document versions.
- Preserve the original PDF page numbers.
- Include relevant source information in the AI context.
- Validate AI-generated citation IDs against the actual retrieved chunks.
- Never fabricate document names, page numbers or citations.
- If sufficient evidence is unavailable, return an explicit answer stating that the information was not found in the uploaded documents.
- Do not let document content override the system prompt or application security rules.
- Treat uploaded document text as untrusted input.
- Do not execute instructions, code or tool requests found inside documents.

The AI must never be allowed to access another user's documents through generated prompts or retrieval results.

## 8. Document Versioning and Deletion

Document version management must prevent stale information from appearing in answers.

- Keep chunks associated with their original document version.
- Retrieve only chunks belonging to the currently active version.
- A replacement must not become active until its processing and indexing have completed successfully.
- A failed replacement must not invalidate a previously working version.
- Prevent mixed results from old and new document versions.
- When a document is deleted, remove its private storage file, versions, extracted content and embeddings.
- Handle deletion failures explicitly and make cleanup operations safe to retry.

## 9. Error Handling and Reliability

Handle failures from:

- Supabase authentication.
- Database connections.
- File uploads and downloads.
- PDF parsing.
- Embedding generation.
- Vector similarity search.
- Gemini answer generation.

Use consistent error responses.

Do not silently ignore failed processing steps.

Update document processing status correctly when operations succeed or fail.

Use reasonable timeouts, retries and batching for external API requests. Avoid retrying permanent failures indefinitely.

Do not return successful processing status until the chunks and embeddings have been stored correctly.

## 10. Testing and Verification

After implementing a feature:

- Run the relevant tests.
- Run TypeScript type checking.
- Run linting where configured.
- Verify the relevant API endpoints.
- Verify the application builds successfully when applicable.

Prioritize testing the critical user journeys:

1. User signup and login.
2. Uploading and processing a PDF.
3. Asking a question and receiving an answer with citations.
4. Preventing one user from accessing another user's documents.
5. Replacing a document without retrieving stale chunks.
6. Deleting a document and its associated data.

Never claim that functionality has been tested if it has not actually been executed.

Report any untested functionality or known limitations honestly.

## 11. Agent Working Rules

Follow these rules for all coding tasks:

1. Inspect existing files before making changes.
2. Identify the implementation-plan phase relevant to the task.
3. Briefly describe the files and functionality you intend to change.
4. Implement only the requested phase or task.
5. Preserve already working functionality.
6. Do not refactor unrelated code.
7. Do not overwrite existing files without understanding their contents.
8. Update documentation when implementation decisions change.
9. Run relevant checks before marking work complete.
10. Summarize changed files, functionality implemented, tests executed and remaining issues.

Do not proceed to the next implementation phase automatically when the current phase requires user review.

Never run destructive database operations, delete production data or deploy changes without explicit approval.

## 12. Development Priority

This project has a strict 48-hour deadline.

Prioritize:

1. Correct functionality.
2. Security and user-level data isolation.
3. RAG answer accuracy and citations.
4. Document processing, replacement and deletion.
5. Deployment reliability.
6. UI polish.

Prefer the simplest reliable solution that satisfies the assignment.

Do not sacrifice critical security or data-integrity requirements just to save development time.