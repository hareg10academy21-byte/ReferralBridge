import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { getAllowedOrigins } from './config/env.js';
import { requireTrustedOrigin } from './middleware/csrfOrigin.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  // Trust single reverse proxy hop (Render / Vercel) for req.protocol and req.ip
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: getAllowedOrigins(),
      credentials: true,
      allowedHeaders: ['Content-Type'],
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    }),
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '256kb' }));
  app.use(requireTrustedOrigin);

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
