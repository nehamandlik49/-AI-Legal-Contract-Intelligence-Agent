import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../src/server/app.ts';

const app = createApiApp();

type VercelRequest = IncomingMessage & {
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

export default function handler(req: VercelRequest, res: ServerResponse) {
  // Normalize req.url in case Vercel forwards rewritten path segments or omits /api prefix
  const currentUrl = req.url ?? '/';
  if (!currentUrl.startsWith('/api')) {
    const queryPath = req.query?.path;
    if (Array.isArray(queryPath) && queryPath.length > 0) {
      req.url = `/api/${queryPath.join('/')}`;
    } else if (typeof queryPath === 'string' && queryPath.length > 0) {
      req.url = `/api/${queryPath}`;
    } else {
      req.url = `/api${currentUrl.startsWith('/') ? '' : '/'}${currentUrl}`;
    }
  }

  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
