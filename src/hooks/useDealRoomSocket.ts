import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  Clause,
  ClauseComment,
  ClauseStatus,
  CollaboratorPresence,
  CounselRoleId,
  DealRoomFull,
  RiskSeverity,
  VersionSnapshot,
} from '../types/contract.ts';

export interface ReviewerIdentity {
  clientId: string;
  name: string;
  role: string;
  roleId: CounselRoleId;
  color: string;
}

interface UseDealRoomSocketResult {
  dealData: DealRoomFull | null;
  presence: CollaboratorPresence[];
  connected: boolean;
  loading: boolean;
  error: string | null;
  sendClauseUpdate: (params: {
    clauseId: string;
    newText?: string;
    newSeverity?: RiskSeverity;
    newStatus?: ClauseStatus;
    appliedMitigationLabel?: string | null;
    summary: string;
  }) => void;
  sendFocusClause: (clauseId: string | null) => void;
  sendComment: (clauseId: string, body: string) => void;
  toggleComment: (commentId: string, resolved: boolean) => void;
  refreshDeal: () => Promise<void>;
}

export function useDealRoomSocket(
  dealId: string,
  identity: ReviewerIdentity,
  focusedClauseId: string | null,
  sessionToken: string | null,
  onRoomError?: (message: string) => void
): UseDealRoomSocketResult {
  const [dealData, setDealData] = useState<DealRoomFull | null>(null);
  const [presence, setPresence] = useState<CollaboratorPresence[]>([]);
  const [connected, setConnected] = useState(false);
  const [httpFallback, setHttpFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pendingQueueRef = useRef<Array<Record<string, unknown>>>([]);
  const reconnectTimerRef = useRef<number | null>(null);
  const focusedRef = useRef<string | null>(focusedClauseId);
  focusedRef.current = focusedClauseId;

  const identityRef = useRef(identity);
  identityRef.current = identity;

  const tokenRef = useRef(sessionToken);
  tokenRef.current = sessionToken;

  const roomErrorRef = useRef(onRoomError);
  roomErrorRef.current = onRoomError;

  const httpFallbackRef = useRef(httpFallback);
  httpFallbackRef.current = httpFallback;

  const fetchInitialDeal = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await fetch(`/api/deals/${encodeURIComponent(dealId)}`);
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errData.error || `Failed to load deal room (HTTP ${res.status}).`
        );
      }
      const data = (await res.json()) as DealRoomFull & {
        presence?: CollaboratorPresence[];
      };
      setError(null);
      setDealData({
        deal: data.deal,
        clauses: data.clauses,
        comments: data.comments,
        versions: data.versions,
      });
      if (data.presence && data.presence.length > 0) {
        setPresence(data.presence);
      } else if (httpFallbackRef.current) {
        setPresence([
          {
            clientId: identityRef.current.clientId,
            name: identityRef.current.name,
            role: identityRef.current.role,
            roleId: identityRef.current.roleId,
            color: identityRef.current.color,
            focusedClauseId: focusedRef.current,
            lastActiveAt: new Date().toISOString(),
          },
        ]);
      }
      if (httpFallbackRef.current) {
        setConnected(true);
      }
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof Error ? err.message : 'Unable to load deal room.'
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [dealId]);

  useEffect(() => {
    void fetchInitialDeal(false);
  }, [fetchInitialDeal]);

  useEffect(() => {
    const isVercelServerless =
      typeof window !== 'undefined' &&
      window.location.hostname.endsWith('.vercel.app');

    if (isVercelServerless) {
      setHttpFallback(true);
      setConnected(true);
      setPresence([
        {
          clientId: identityRef.current.clientId,
          name: identityRef.current.name,
          role: identityRef.current.role,
          roleId: identityRef.current.roleId,
          color: identityRef.current.color,
          focusedClauseId: focusedRef.current,
          lastActiveAt: new Date().toISOString(),
        },
      ]);
      return;
    }

    let closedByCleanup = false;
    let attempt = 0;
    let openedOnce = false;

    function connect(): void {
      if (closedByCleanup) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        openedOnce = true;
        attempt = 0;
        setHttpFallback(false);
        setConnected(true);
        ws.send(
          JSON.stringify({
            type: 'room:join',
            payload: {
              dealId,
              token: tokenRef.current,
              clientId: identityRef.current.clientId,
              name: identityRef.current.name,
              role: identityRef.current.role,
              roleId: identityRef.current.roleId,
              color: identityRef.current.color,
              focusedClauseId: focusedRef.current,
            },
          })
        );

        while (pendingQueueRef.current.length > 0) {
          const queued = pendingQueueRef.current.shift();
          if (queued) {
            ws.send(JSON.stringify(queued));
          }
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type: string;
            payload?: unknown;
          };

          if (msg.type === 'room:error' && msg.payload) {
            const p = msg.payload as { message?: string };
            if (p.message) {
              roomErrorRef.current?.(p.message);
            }
            return;
          }

          if (msg.type === 'deal:sync' && msg.payload) {
            const p = msg.payload as DealRoomFull & {
              presence?: CollaboratorPresence[];
            };
            setDealData({
              deal: p.deal,
              clauses: p.clauses,
              comments: p.comments,
              versions: p.versions,
            });
            if (p.presence) setPresence(p.presence);
            setLoading(false);
            return;
          }

          if (msg.type === 'presence:updated' && msg.payload) {
            const p = msg.payload as { presence: CollaboratorPresence[] };
            setPresence(p.presence);
            return;
          }

          if (msg.type === 'clause:updated' && msg.payload) {
            const p = msg.payload as {
              clause: Clause;
              version: VersionSnapshot;
              currentVersion: string;
            };
            setDealData((prev) => {
              if (!prev || prev.deal.id !== p.clause.dealId) return prev;
              const versionExists = prev.versions.some(
                (v) => v.id === p.version.id
              );
              return {
                ...prev,
                deal: {
                  ...prev.deal,
                  currentVersion: p.currentVersion,
                  updatedAt: p.version.createdAt,
                },
                clauses: prev.clauses.map((c) =>
                  c.id === p.clause.id ? p.clause : c
                ),
                versions: versionExists
                  ? prev.versions
                  : [...prev.versions, p.version],
              };
            });
            return;
          }

          if (msg.type === 'comment:added' && msg.payload) {
            const p = msg.payload as { comment: ClauseComment };
            setDealData((prev) => {
              if (!prev || prev.deal.id !== p.comment.dealId) return prev;
              if (prev.comments.some((c) => c.id === p.comment.id)) {
                return prev;
              }
              return {
                ...prev,
                comments: [...prev.comments, p.comment],
              };
            });
            return;
          }

          if (msg.type === 'comment:updated' && msg.payload) {
            const p = msg.payload as { comment: ClauseComment };
            setDealData((prev) => {
              if (!prev || prev.deal.id !== p.comment.dealId) return prev;
              return {
                ...prev,
                comments: prev.comments.map((c) =>
                  c.id === p.comment.id ? p.comment : c
                ),
              };
            });
          }
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onclose = () => {
        if (closedByCleanup) return;
        // On serverless platforms like Vercel, WS upgrade never succeeds; fall back cleanly to HTTP sync
        if (!openedOnce && attempt >= 1) {
          setHttpFallback(true);
          setConnected(true);
          setPresence([
            {
              clientId: identityRef.current.clientId,
              name: identityRef.current.name,
              role: identityRef.current.role,
              roleId: identityRef.current.roleId,
              color: identityRef.current.color,
              focusedClauseId: focusedRef.current,
              lastActiveAt: new Date().toISOString(),
            },
          ]);
          return;
        }
        setConnected(false);
        const delay = Math.min(1000 * 2 ** attempt, 8000);
        attempt += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };
    }

    connect();

    return () => {
      closedByCleanup = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [dealId, identity.name, identity.role]);

  const hasLoadedDeal = dealData !== null;
  useEffect(() => {
    if (!httpFallback || !hasLoadedDeal) return;
    const poll = window.setInterval(() => {
      void fetchInitialDeal(true);
    }, 5000);
    return () => window.clearInterval(poll);
  }, [httpFallback, hasLoadedDeal, fetchInitialDeal]);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (tokenRef.current) {
      h.Authorization = `Bearer ${tokenRef.current}`;
    }
    return h;
  }, []);

  const emitOrQueue = useCallback((message: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    } else if (!httpFallbackRef.current) {
      pendingQueueRef.current.push(message);
    }
  }, []);

  const sendFocusClause = useCallback(
    (clauseId: string | null) => {
      emitOrQueue({
        type: 'presence:focus',
        payload: { clauseId },
      });
    },
    [emitOrQueue]
  );

  const sendClauseUpdate = useCallback(
    (params: {
      clauseId: string;
      newText?: string;
      newSeverity?: RiskSeverity;
      newStatus?: ClauseStatus;
      appliedMitigationLabel?: string | null;
      summary: string;
    }) => {
      setDealData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          clauses: prev.clauses.map((c) =>
            c.id === params.clauseId
              ? {
                  ...c,
                  currentText: params.newText ?? c.currentText,
                  severity: params.newSeverity ?? c.severity,
                  status: params.newStatus ?? c.status,
                  appliedMitigationLabel:
                    params.appliedMitigationLabel !== undefined
                      ? params.appliedMitigationLabel
                      : c.appliedMitigationLabel,
                  updatedBy: identityRef.current.name,
                  updatedAt: new Date().toISOString(),
                }
              : c
          ),
        };
      });

      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'clause:update', payload: params }));
        return;
      }

      if (httpFallbackRef.current) {
        void fetch(
          `/api/deals/${encodeURIComponent(dealId)}/clauses/${encodeURIComponent(params.clauseId)}`,
          {
            method: 'PATCH',
            headers: authHeaders(),
            body: JSON.stringify(params),
          }
        )
          .then(async (res) => {
            const data = (await res.json().catch(() => ({}))) as {
              clause?: Clause;
              version?: VersionSnapshot;
              currentVersion?: string;
              error?: string;
            };
            if (!res.ok) {
              if (data.error) roomErrorRef.current?.(data.error);
              return;
            }
            if (data.clause && data.version && data.currentVersion) {
              setDealData((prev) => {
                if (!prev) return prev;
                const versionExists = prev.versions.some(
                  (v) => v.id === data.version!.id
                );
                return {
                  ...prev,
                  deal: {
                    ...prev.deal,
                    currentVersion: data.currentVersion!,
                    updatedAt: data.version!.createdAt,
                  },
                  clauses: prev.clauses.map((c) =>
                    c.id === data.clause!.id ? data.clause! : c
                  ),
                  versions: versionExists
                    ? prev.versions
                    : [...prev.versions, data.version!],
                };
              });
            }
          })
          .catch(() => {
            roomErrorRef.current?.('Unable to sync clause edit.');
          });
      } else {
        pendingQueueRef.current.push({
          type: 'clause:update',
          payload: params,
        });
      }
    },
    [dealId, authHeaders]
  );

  const sendComment = useCallback(
    (clauseId: string, body: string) => {
      const id = `cmt-${crypto.randomUUID().slice(0, 8)}`;
      const optimistic: ClauseComment = {
        id,
        dealId,
        clauseId,
        authorName: identityRef.current.name,
        authorRole: identityRef.current.role,
        authorColor: identityRef.current.color,
        body,
        resolved: false,
        createdAt: new Date().toISOString(),
      };

      setDealData((prev) => {
        if (!prev) return prev;
        if (prev.comments.some((c) => c.id === id)) return prev;
        return {
          ...prev,
          comments: [...prev.comments, optimistic],
        };
      });

      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'comment:add',
            payload: { id, clauseId, body },
          })
        );
        return;
      }

      if (httpFallbackRef.current) {
        void fetch(`/api/deals/${encodeURIComponent(dealId)}/comments`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            id,
            clauseId,
            body,
            color: identityRef.current.color,
          }),
        }).catch(() => {
          roomErrorRef.current?.('Unable to save comment.');
        });
      } else {
        pendingQueueRef.current.push({
          type: 'comment:add',
          payload: { id, clauseId, body },
        });
      }
    },
    [dealId, authHeaders]
  );

  const toggleComment = useCallback(
    (commentId: string, resolved: boolean) => {
      setDealData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          comments: prev.comments.map((c) =>
            c.id === commentId ? { ...c, resolved } : c
          ),
        };
      });

      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'comment:toggle',
            payload: { commentId, resolved },
          })
        );
        return;
      }

      if (httpFallbackRef.current) {
        void fetch(
          `/api/deals/${encodeURIComponent(dealId)}/comments/${encodeURIComponent(commentId)}`,
          {
            method: 'PATCH',
            headers: authHeaders(),
            body: JSON.stringify({ resolved }),
          }
        ).catch(() => {
          roomErrorRef.current?.('Unable to update comment.');
        });
      } else {
        pendingQueueRef.current.push({
          type: 'comment:toggle',
          payload: { commentId, resolved },
        });
      }
    },
    [dealId, authHeaders]
  );

  return {
    dealData,
    presence,
    connected,
    loading,
    error,
    sendClauseUpdate,
    sendFocusClause,
    sendComment,
    toggleComment,
    refreshDeal: () => fetchInitialDeal(false),
  };
}
