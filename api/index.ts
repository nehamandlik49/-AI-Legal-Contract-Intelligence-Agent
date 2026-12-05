import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../src/server/app.ts';

const app = createApiApp();

type VercelRequest = IncomingMessage & {
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

export default function handler(req: VercelRequest, res: ServerResponse) {
  const parsed = new URL(req.url || '/', 'http://localhost');
  const rawQueryPath = parsed.searchParams.get('__path') ?? req.query?.__path;
  const rewrittenPath = Array.isArray(rawQueryPath)
    ? rawQueryPath.join('/')
    : rawQueryPath;

  if (typeof rewrittenPath === 'string' && rewrittenPath.length > 0) {
    parsed.searchParams.delete('__path');
    const cleanSubpath = rewrittenPath.replace(/^\/+/, '');
    const qs = parsed.searchParams.toString();
    req.url = `/api/${cleanSubpath}${qs ? `?${qs}` : ''}`;
  } else if (!parsed.pathname.startsWith('/api')) {
    req.url = `/api${parsed.pathname === '/' ? '' : parsed.pathname}${parsed.search}`;
  }

  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
