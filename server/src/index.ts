import express from 'express';
import cors from 'cors';
import { authMiddleware } from './middleware/auth.middleware';
import { errorMiddleware } from './middleware/error.middleware';
import documentsRouter from './routes/documents.routes';
import chatRouter from './routes/chat.routes';

const app = express();

// Support comma-separated list of allowed origins e.g. "https://foo.vercel.app,https://bar.com"
const CORS_ORIGINS = (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (server-to-server, curl, Vercel health checks)
    // and OPTIONS preflights which may have no origin in some clients
    if (!origin) {
      callback(null, true);
      return;
    }
    if (CORS_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: origin ${origin} not allowed`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Explicitly handle preflight for all routes
app.options('*', cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  res.json({ userId: req.userId });
});

app.use('/api/documents', documentsRouter);
app.use('/api/chat', chatRouter);

// Global error handler — must be registered after all routes
app.use(errorMiddleware);

// Only start the HTTP server when running directly (not in Vercel serverless)
if (process.env.VERCEL !== '1') {
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 5000;
  const server = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  process.on('unhandledRejection', (reason) => {
    console.error('[UNHANDLED REJECTION]', reason);
    server.close(() => process.exit(1));
  });
}

export default app;
