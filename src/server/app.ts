import crypto from 'node:crypto';
import express, { type Express } from 'express';
import multer from 'multer';
import {
  type AuthenticatedRequest,
  issueSessionToken,
  requirePermission,
  requireSession,
} from './auth.ts';
import {
  addClauseComment,
  createDealWithClauses,
  deleteDeal,
  getDealFull,
  listDeals,
  restoreVersionSnapshot,
  toggleCommentResolved,
  updateClauseAndRecordVersion,
} from './db.ts';
import {
  extractTextFromBuffer,
  MAX_UPLOAD_BYTES,
} from './documentParser.ts';
import {
  analyzeContractWithGemini,
  askCounselAgent,
  generateCustomClauseMitigation,
} from './gemini.ts';
import type {
  ClauseStatus,
  CollaboratorPresence,
  CounselMessage,
  DealCategory,
  DealRoom,
  JurisdictionCode,
  NegotiationPosture,
  RiskSeverity,
} from '../types/contract.ts';

export interface ApiHooks {
  getRoomPresence?: (dealId: string) => CollaboratorPresence[];
  broadcastToRoom?: (dealId: string, payload: unknown) => void;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
});

export function createApiApp(hooks: ApiHooks = {}): Express {
  const app = express();
  app.use((req, _res, next) => {
    const rawReq = req as unknown as {
      body?: unknown;
      _body?: boolean;
      readableEnded?: boolean;
    };
    if (
      rawReq.body !== undefined &&
      typeof rawReq.body === 'object' &&
      !rawReq._body &&
      rawReq.readableEnded
    ) {
      rawReq._body = true;
    }
    next();
  });
  app.use(express.json({ limit: '2mb' }));

  const getPresence = hooks.getRoomPresence ?? (() => []);
  const broadcast = hooks.broadcastToRoom ?? (() => {});

  // 1. Health & Diagnostics
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // 2. Session & Role Assignment (Zero-login-wall seamless RBAC session)
  app.post('/api/auth/session', (req, res) => {
    const body = req.body as {
      clientId?: string;
      name?: string;
      roleId?: string;
    };
    const clientId =
      (body.clientId ?? '').trim() || `rev-${crypto.randomUUID().slice(0, 8)}`;
    const name = (body.name ?? '').trim() || 'Elena Vance';

    const { token, claims } = issueSessionToken({
      clientId,
      name,
      roleId: body.roleId,
    });
    res.json({ token, session: claims });
  });

  // 3. List all Deal Rooms
  app.get('/api/deals', (_req, res) => {
    try {
      const deals = listDeals();
      res.json({ deals });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to list deals';
      res.status(500).json({ error: message });
    }
  });

  // 4. Fetch full Deal Room state
  app.get('/api/deals/:dealId', (req, res) => {
    try {
      const full = getDealFull(req.params.dealId);
      if (!full) {
        res.status(404).json({ error: 'Deal room not found.' });
        return;
      }
      res.json({
        ...full,
        presence: getPresence(req.params.dealId),
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load deal';
      res.status(500).json({ error: message });
    }
  });

  // 5. Extract text from uploaded PDF/DOCX/TXT/MD file
  app.post('/api/extract-file', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No contract file provided.' });
        return;
      }
      const parsed = await extractTextFromBuffer({
        originalname: req.file.originalname,
        buffer: req.file.buffer,
      });
      res.json(parsed);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'File extraction failed';
      res.status(400).json({ error: message });
    }
  });

  // 6. Analyze new contract with Gemini AI & create Deal Room
  app.post(
    '/api/deals/analyze',
    requireSession,
    requirePermission('canAnalyzeContract'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const body = req.body as {
          title?: string;
          counterparty?: string;
          category?: DealCategory;
          rawText?: string;
          jurisdictions?: JurisdictionCode[];
          posture?: NegotiationPosture;
        };

        const title = (body.title ?? '').trim();
        const counterparty = (
          body.counterparty ?? 'Counterparty Counsel'
        ).trim();
        const rawText = (body.rawText ?? '').trim();
        const category: DealCategory = body.category ?? 'Enterprise SaaS';
        const posture: NegotiationPosture = body.posture ?? 'buyer_protective';
        const validJurisdictions = (
          body.jurisdictions ?? ['US', 'EU', 'UK', 'India']
        ).filter((j): j is JurisdictionCode =>
          ['US', 'EU', 'UK', 'India'].includes(j)
        );
        const jurisdictions: JurisdictionCode[] =
          validJurisdictions.length > 0
            ? validJurisdictions
            : ['US', 'EU', 'UK', 'India'];

        if (!title || rawText.length < 40) {
          res.status(400).json({
            error:
              'Please provide a deal title and at least 40 characters of contract text.',
          });
          return;
        }

        const dealId = `deal-${crypto.randomUUID().slice(0, 8)}`;
        const analysis = await analyzeContractWithGemini({
          dealId,
          title,
          counterparty,
          category,
          rawText,
          jurisdictions,
          posture,
        });

        const now = new Date().toISOString();
        const deal: DealRoom = {
          id: dealId,
          title,
          counterparty,
          category,
          jurisdictions,
          posture,
          executiveSummary: analysis.executiveSummary,
          currentVersion: 'v1.0',
          createdAt: now,
          updatedAt: now,
        };

        const created = createDealWithClauses({
          deal,
          clauses: analysis.clauses,
          authorName: req.sessionClaims!.name,
          authorRole: req.sessionClaims!.roleLabel,
        });

        res.status(201).json(created);
      } catch (err) {
        console.error('Contract analysis error:', err);
        const message =
          err instanceof Error ? err.message : 'Contract analysis failed';
        res.status(500).json({ error: message });
      }
    }
  );

  // 7. Delete Deal Room (Lead Counsel only)
  app.delete(
    '/api/deals/:dealId',
    requireSession,
    requirePermission('canDeleteDeal'),
    (req: AuthenticatedRequest, res) => {
      const deleted = deleteDeal(String(req.params.dealId));
      if (!deleted) {
        res.status(404).json({ error: 'Deal room not found.' });
        return;
      }
      res.json({ deleted: true, dealId: String(req.params.dealId) });
    }
  );

  // 8. RESTful Clause Update + Automated Version Snapshot
  app.patch(
    '/api/deals/:dealId/clauses/:clauseId',
    requireSession,
    requirePermission('canEditClauses'),
    (req: AuthenticatedRequest, res) => {
      const dealId = String(req.params.dealId);
      const clauseId = String(req.params.clauseId);
      const body = req.body as {
        newText?: string;
        newSeverity?: RiskSeverity;
        newStatus?: ClauseStatus;
        appliedMitigationLabel?: string | null;
        summary?: string;
      };

      const updated = updateClauseAndRecordVersion({
        dealId,
        clauseId,
        newText: body.newText,
        newSeverity: body.newSeverity,
        newStatus: body.newStatus,
        appliedMitigationLabel: body.appliedMitigationLabel,
        authorName: req.sessionClaims!.name,
        authorRole: req.sessionClaims!.roleLabel,
        summary: (body.summary ?? 'Updated clause text').slice(0, 240),
      });

      if (!updated) {
        res.status(404).json({ error: 'Clause or deal room not found.' });
        return;
      }

      broadcast(dealId, { type: 'clause:updated', payload: updated });
      res.json(updated);
    }
  );

  // 9. Custom AI Clause Mitigation Generator
  app.post(
    '/api/deals/:dealId/clauses/:clauseId/custom-mitigation',
    requireSession,
    requirePermission('canEditClauses'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const dealId = String(req.params.dealId);
        const clauseId = String(req.params.clauseId);
        const body = req.body as {
          instruction?: string;
          applyImmediately?: boolean;
        };
        const instruction = (body.instruction ?? '').trim();
        if (!instruction) {
          res.status(400).json({ error: 'Drafting instruction is required.' });
          return;
        }

        const full = getDealFull(dealId);
        if (!full) {
          res.status(404).json({ error: 'Deal room not found.' });
          return;
        }
        const clause = full.clauses.find((c) => c.id === clauseId);
        if (!clause) {
          res.status(404).json({ error: 'Clause not found.' });
          return;
        }

        const mitigation = await generateCustomClauseMitigation({
          deal: full.deal,
          clause,
          instruction,
        });

        const updated = updateClauseAndRecordVersion({
          dealId,
          clauseId,
          newText: body.applyImmediately ? mitigation.proposedText : undefined,
          newSeverity: body.applyImmediately ? 'low' : undefined,
          newStatus: body.applyImmediately ? 'mitigated' : undefined,
          appliedMitigationLabel: body.applyImmediately
            ? mitigation.label
            : undefined,
          authorName: req.sessionClaims!.name,
          authorRole: req.sessionClaims!.roleLabel,
          summary: body.applyImmediately
            ? `Applied custom AI redline to Section ${clause.sectionNumber}: ${mitigation.label}`
            : `Generated custom AI mitigation option for Section ${clause.sectionNumber}`,
          extraMitigation: mitigation,
        });

        if (!updated) {
          res.status(404).json({ error: 'Unable to update clause.' });
          return;
        }

        broadcast(dealId, {
          type: 'clause:updated',
          payload: updated,
        });

        res.json({ mitigation, ...updated });
      } catch (err) {
        console.error('Custom mitigation error:', err);
        const message =
          err instanceof Error ? err.message : 'Custom mitigation failed';
        res.status(500).json({ error: message });
      }
    }
  );

  // 10. Context-Aware Counsel Q&A
  app.post('/api/deals/:dealId/counsel', async (req, res) => {
    try {
      const { dealId } = req.params;
      const body = req.body as {
        clauseId?: string | null;
        question?: string;
        history?: CounselMessage[];
      };

      const question = (body.question ?? '').trim();
      if (!question) {
        res.status(400).json({ error: 'Question cannot be empty.' });
        return;
      }

      const full = getDealFull(dealId);
      if (!full) {
        res.status(404).json({ error: 'Deal room not found.' });
        return;
      }

      const clause = body.clauseId
        ? full.clauses.find((c) => c.id === body.clauseId) ?? null
        : null;

      const reply = await askCounselAgent({
        deal: full.deal,
        clause,
        question,
        history: body.history ?? [],
      });

      res.json(reply);
    } catch (err) {
      console.error('Counsel Q&A error:', err);
      const message =
        err instanceof Error ? err.message : 'Counsel query failed';
      res.status(500).json({ error: message });
    }
  });

  // 11. Restore Historical Version Snapshot (Lead Counsel only)
  app.post(
    '/api/deals/:dealId/versions/:versionId/restore',
    requireSession,
    requirePermission('canRestoreVersion'),
    (req: AuthenticatedRequest, res) => {
      try {
        const dealId = String(req.params.dealId);
        const versionId = String(req.params.versionId);
        const restored = restoreVersionSnapshot({
          dealId,
          targetVersionId: versionId,
          authorName: req.sessionClaims!.name,
          authorRole: req.sessionClaims!.roleLabel,
        });

        if (!restored) {
          res.status(404).json({ error: 'Version snapshot not found.' });
          return;
        }

        broadcast(dealId, {
          type: 'deal:sync',
          payload: {
            ...restored,
            presence: getPresence(dealId),
          },
        });

        res.json(restored);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Failed to restore version';
        res.status(500).json({ error: message });
      }
    }
  );

  // 12. RESTful Team Comments (Create & Resolve)
  app.post(
    '/api/deals/:dealId/comments',
    requireSession,
    requirePermission('canComment'),
    (req: AuthenticatedRequest, res) => {
      const dealId = String(req.params.dealId);
      const body = req.body as {
        id?: string;
        clauseId?: string;
        body?: string;
        color?: string;
      };
      const clauseId = String(body.clauseId ?? '').trim();
      const text = String(body.body ?? '').trim();
      if (!clauseId || !text) {
        res.status(400).json({ error: 'clauseId and body are required.' });
        return;
      }
      const commentId =
        typeof body.id === 'string' && body.id.trim()
          ? body.id.trim().slice(0, 64)
          : `cmt-${crypto.randomUUID().slice(0, 8)}`;
      const comment = addClauseComment({
        id: commentId,
        dealId,
        clauseId,
        authorName: req.sessionClaims!.name,
        authorRole: req.sessionClaims!.roleLabel,
        authorColor: (body.color ?? '#1E3A8A').slice(0, 20),
        body: text.slice(0, 2000),
      });
      if (!comment) {
        res.status(404).json({ error: 'Clause not found.' });
        return;
      }
      broadcast(dealId, { type: 'comment:added', payload: { comment } });
      res.status(201).json({ comment });
    }
  );

  app.patch(
    '/api/deals/:dealId/comments/:commentId',
    requireSession,
    requirePermission('canComment'),
    (req: AuthenticatedRequest, res) => {
      const dealId = String(req.params.dealId);
      const commentId = String(req.params.commentId);
      const body = req.body as { resolved?: boolean };
      const comment = toggleCommentResolved({
        dealId,
        commentId,
        resolved: Boolean(body.resolved),
      });
      if (!comment) {
        res.status(404).json({ error: 'Comment not found.' });
        return;
      }
      broadcast(dealId, { type: 'comment:updated', payload: { comment } });
      res.json({ comment });
    }
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
