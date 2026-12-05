import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { createApiApp } from './src/server/app.ts';
import {
  normalizeRoleId,
  verifySessionToken,
} from './src/server/auth.ts';
import {
  addClauseComment,
  getDealFull,
  toggleCommentResolved,
  updateClauseAndRecordVersion,
} from './src/server/db.ts';
import {
  type ClauseStatus,
  type CollaboratorPresence,
  type CounselRoleId,
  ROLE_DEFINITIONS,
  type RiskSeverity,
} from './src/types/contract.ts';

const PORT = 3000;

interface RoomClientMeta {
  ws: WebSocket;
  dealId: string;
  roleId: CounselRoleId;
  presence: CollaboratorPresence;
}

const roomClients = new Map<string, Set<RoomClientMeta>>();

function getRoomPresence(dealId: string): CollaboratorPresence[] {
  const clients = roomClients.get(dealId);
  if (!clients) return [];
  const deduped = new Map<string, CollaboratorPresence>();
  for (const client of clients) {
    deduped.set(client.presence.clientId, client.presence);
  }
  return Array.from(deduped.values());
}

function broadcastToRoom(dealId: string, payload: unknown): void {
  const clients = roomClients.get(dealId);
  if (!clients) return;
  const serialized = JSON.stringify(payload);
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(serialized);
    }
  }
}

async function startServer(): Promise<void> {
  const app = createApiApp({
    getRoomPresence,
    broadcastToRoom,
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const urlPath = request.url || '';
    if (urlPath.startsWith('/ws')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    let clientMeta: RoomClientMeta | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          payload?: Record<string, unknown>;
        };
        const payload = msg.payload ?? {};

        if (msg.type === 'room:join') {
          const dealId = String(payload.dealId ?? '');
          const token =
            typeof payload.token === 'string' ? payload.token : '';
          const verifiedClaims = token ? verifySessionToken(token) : null;

          const roleId: CounselRoleId = verifiedClaims
            ? verifiedClaims.roleId
            : normalizeRoleId(
                typeof payload.roleId === 'string' ? payload.roleId : undefined
              );
          const roleDef = ROLE_DEFINITIONS[roleId];

          const clientId = verifiedClaims
            ? verifiedClaims.clientId
            : String(payload.clientId ?? crypto.randomUUID());
          const name = verifiedClaims
            ? verifiedClaims.name
            : String(payload.name ?? 'Counsel').slice(0, 60);
          const role = roleDef.label;
          const color = String(payload.color ?? '#1E3A8A').slice(0, 20);
          const focusedClauseId =
            typeof payload.focusedClauseId === 'string'
              ? payload.focusedClauseId
              : null;

          const dealFull = getDealFull(dealId);
          if (!dealFull) {
            ws.send(
              JSON.stringify({
                type: 'room:error',
                payload: { message: 'Deal room not found.' },
              })
            );
            return;
          }

          if (clientMeta) {
            const oldSet = roomClients.get(clientMeta.dealId);
            oldSet?.delete(clientMeta);
            broadcastToRoom(clientMeta.dealId, {
              type: 'presence:updated',
              payload: { presence: getRoomPresence(clientMeta.dealId) },
            });
          }

          clientMeta = {
            ws,
            dealId,
            roleId,
            presence: {
              clientId,
              name,
              role,
              roleId,
              color,
              focusedClauseId,
              lastActiveAt: new Date().toISOString(),
            },
          };

          if (!roomClients.has(dealId)) {
            roomClients.set(dealId, new Set());
          }
          roomClients.get(dealId)!.add(clientMeta);

          ws.send(
            JSON.stringify({
              type: 'deal:sync',
              payload: {
                ...dealFull,
                presence: getRoomPresence(dealId),
              },
            })
          );

          broadcastToRoom(dealId, {
            type: 'presence:updated',
            payload: { presence: getRoomPresence(dealId) },
          });
          return;
        }

        if (!clientMeta) return;
        const activeDealId = clientMeta.dealId;
        const permissions = ROLE_DEFINITIONS[clientMeta.roleId].permissions;

        if (msg.type === 'presence:focus') {
          clientMeta.presence.focusedClauseId =
            typeof payload.clauseId === 'string' ? payload.clauseId : null;
          clientMeta.presence.lastActiveAt = new Date().toISOString();
          broadcastToRoom(activeDealId, {
            type: 'presence:updated',
            payload: { presence: getRoomPresence(activeDealId) },
          });
          return;
        }

        if (msg.type === 'clause:update') {
          if (!permissions.canEditClauses) {
            ws.send(
              JSON.stringify({
                type: 'room:error',
                payload: {
                  message: `Role "${clientMeta.presence.role}" cannot edit clauses.`,
                },
              })
            );
            return;
          }

          const clauseId = String(payload.clauseId ?? '');
          const newText =
            typeof payload.newText === 'string' ? payload.newText : undefined;
          const newSeverity =
            typeof payload.newSeverity === 'string'
              ? (payload.newSeverity as RiskSeverity)
              : undefined;
          const newStatus =
            typeof payload.newStatus === 'string'
              ? (payload.newStatus as ClauseStatus)
              : undefined;
          const appliedMitigationLabel =
            typeof payload.appliedMitigationLabel === 'string' ||
            payload.appliedMitigationLabel === null
              ? payload.appliedMitigationLabel
              : undefined;
          const summary = String(
            payload.summary ?? 'Updated clause text'
          ).slice(0, 240);

          const updated = updateClauseAndRecordVersion({
            dealId: activeDealId,
            clauseId,
            newText,
            newSeverity,
            newStatus,
            appliedMitigationLabel,
            authorName: clientMeta.presence.name,
            authorRole: clientMeta.presence.role,
            summary,
          });

          if (updated) {
            broadcastToRoom(activeDealId, {
              type: 'clause:updated',
              payload: updated,
            });
          }
          return;
        }

        if (msg.type === 'comment:add') {
          if (!permissions.canComment) return;
          const commentId = String(
            payload.id ?? `cmt-${crypto.randomUUID().slice(0, 8)}`
          );
          const clauseId = String(payload.clauseId ?? '');
          const bodyText = String(payload.body ?? '').trim();
          if (!clauseId || !bodyText) return;

          const comment = addClauseComment({
            id: commentId,
            dealId: activeDealId,
            clauseId,
            authorName: clientMeta.presence.name,
            authorRole: clientMeta.presence.role,
            authorColor: clientMeta.presence.color,
            body: bodyText.slice(0, 2000),
          });

          if (comment) {
            broadcastToRoom(activeDealId, {
              type: 'comment:added',
              payload: { comment },
            });
          }
          return;
        }

        if (msg.type === 'comment:toggle') {
          if (!permissions.canComment) return;
          const commentId = String(payload.commentId ?? '');
          const resolved = Boolean(payload.resolved);
          if (!commentId) return;

          const comment = toggleCommentResolved({
            dealId: activeDealId,
            commentId,
            resolved,
          });

          if (comment) {
            broadcastToRoom(activeDealId, {
              type: 'comment:updated',
              payload: { comment },
            });
          }
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      if (clientMeta) {
        const set = roomClients.get(clientMeta.dealId);
        set?.delete(clientMeta);
        if (set && set.size === 0) {
          roomClients.delete(clientMeta.dealId);
        } else {
          broadcastToRoom(clientMeta.dealId, {
            type: 'presence:updated',
            payload: { presence: getRoomPresence(clientMeta.dealId) },
          });
        }
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`LexVanguard server listening on http://localhost:${PORT}`);
  });
}

void startServer();
