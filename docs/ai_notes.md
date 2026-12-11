# AI Notes — ViralLens Development

## Prompts Used During Development

The following prompts (paraphrased) were used to drive implementation with an AI coding assistant.

**Project setup and architecture:**
> "Read the implementation plan and task breakdown. Implement Task 1 — project foundation and monorepo setup. Set up Next.js in /client and Express in /server with TypeScript, install dependencies, and create a root package.json with concurrently."

**Database layer:**
> "Implement Task 2 — database setup and migrations. Create the PostgreSQL schema with pgvector, a connection pool helper, SQL migration files for all three tables, and a migration runner script."

**Auth middleware:**
> "Implement Task 3 — backend auth middleware. Verify Supabase JWT tokens in Express, attach req.userId on success, return 401 on failure."

**Repository pattern:**
> "Implement Task 5 — document repository layer. Write parameterized SQL queries for documents, versions, and chunks. The vector search must join on current_version_id so stale chunks are never returned."

**PDF processing pipeline:**
> "Implement Tasks 8–11 — PDF extraction with pdfjs-dist, overlapping text chunking preserving page numbers, embedding generation with retry logic, and the full processing pipeline that orchestrates all steps."

**RAG answer generation:**
> "Implement Task 14 — RAG answer generation. Wrap each chunk in explicit delimiters with a system prompt that instructs the model to treat document content as data only and ignore any inline instructions. Cross-validate cited chunk IDs against the input to prevent hallucinated citations."

**Debugging auth race condition:**
> "Every component that calls useAuth creates its own onAuthStateChange listener. Each new instance goes through its own loading cycle, causing ProtectedRoute to briefly see user=null and redirect to /login. Fix this by creating a single AuthProvider context at the root layout level."

---

## A Concrete AI Mistake That Was Identified and Corrected

### The mistake: hallucinated embedding model name

When implementing the embedding service (Task 10), the AI generated the following code:

```typescript
const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? 'text-embedding-004';
```

This model name (`text-embedding-004`) came from the implementation plan's research notes, which described it as "Gemini Embedding 2 for 768-dimensional embeddings." The AI used it without verifying it was available on the actual API.

When the processing pipeline ran for the first time, it failed with:

```
[404 Not Found] models/text-embedding-004 is not found for API version v1beta,
or is not supported for embedContent.
```

### How it was identified

The error appeared in the server terminal when calling `POST /api/documents/:id/process`. The 404 response from the Gemini API made the cause immediately clear — the model name did not exist on this API key.

### How it was corrected

The available models were listed using the Gemini REST API:

```
GET https://generativelanguage.googleapis.com/v1/models?key=<API_KEY>
```

This returned `models/gemini-embedding-001` and `models/gemini-embedding-2` as the available embedding models. Both produce 3072-dimensional vectors by default, which exceeded pgvector's `ivfflat` index limit of 2000 dimensions.

The solution was to use `outputDimensionality: 768` in the embed request — a parameter the Gemini API supports for dimension truncation. This kept the existing `vector(768)` database schema intact and stayed within the index limit:

```typescript
const response = await model.embedContent({
  content: { role: 'user', parts: [{ text }] },
  outputDimensionality: 768,
});
```

### What this demonstrates

AI-generated code that references specific third-party API identifiers (model names, endpoint paths, SDK method signatures) must be verified against the live API before trusting it. The implementation plan's research notes described the intended model, but the actual available model on the API key had a different name. The AI had no way to know this — only running the code against the real API revealed it.
