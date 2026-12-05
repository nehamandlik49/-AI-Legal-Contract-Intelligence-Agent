import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import type {
  Clause,
  ClauseComment,
  ClauseStatus,
  DealRoom,
  DealRoomFull,
  RiskSeverity,
  VersionClauseSnapshot,
  VersionSnapshot,
} from '../types/contract.ts';
import { SEEDED_DEALS } from './seedDeals.ts';

interface SqliteStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): { changes: number };
}

interface SqliteDatabase {
  pragma(command: string): unknown;
  exec(sql: string): unknown;
  prepare(sql: string): SqliteStatement;
  transaction<T extends (...args: unknown[]) => unknown>(fn: T): T;
}

interface StoreEngine {
  listDeals(): Array<
    DealRoom & { criticalCount: number; highCount: number; clauseCount: number }
  >;
  getDealFull(dealId: string): DealRoomFull | null;
  createDealWithClauses(params: {
    deal: DealRoom;
    clauses: Clause[];
    authorName: string;
    authorRole: string;
  }): DealRoomFull;
  updateClauseAndRecordVersion(params: {
    dealId: string;
    clauseId: string;
    newText?: string;
    newSeverity?: RiskSeverity;
    newStatus?: ClauseStatus;
    appliedMitigationLabel?: string | null;
    authorName: string;
    authorRole: string;
    summary: string;
    extraMitigation?: Clause['mitigations'][number];
  }): { clause: Clause; version: VersionSnapshot; currentVersion: string } | null;
  restoreVersionSnapshot(params: {
    dealId: string;
    targetVersionId: string;
    authorName: string;
    authorRole: string;
  }): DealRoomFull | null;
  addClauseComment(params: {
    id: string;
    dealId: string;
    clauseId: string;
    authorName: string;
    authorRole: string;
    authorColor: string;
    body: string;
  }): ClauseComment | null;
  toggleCommentResolved(params: {
    dealId: string;
    commentId: string;
    resolved: boolean;
  }): ClauseComment | null;
  deleteDeal(dealId: string): boolean;
}

interface DealRow {
  id: string;
  title: string;
  counterparty: string;
  category: DealRoom['category'];
  jurisdictions_json: string;
  posture: DealRoom['posture'];
  executive_summary: string;
  current_version: string;
  created_at: string;
  updated_at: string;
}

interface ClauseRow {
  id: string;
  deal_id: string;
  order_index: number;
  section_number: string;
  title: string;
  original_text: string;
  current_text: string;
  severity: RiskSeverity;
  status: ClauseStatus;
  risk_summary: string;
  detailed_analysis: string;
  jurisdictions_json: string;
  mitigations_json: string;
  applied_mitigation_label: string | null;
  updated_by: string | null;
  updated_at: string;
}

interface CommentRow {
  id: string;
  deal_id: string;
  clause_id: string;
  author_name: string;
  author_role: string;
  author_color: string;
  body: string;
  resolved: number;
  created_at: string;
}

interface VersionRow {
  id: string;
  deal_id: string;
  version_number: string;
  author_name: string;
  author_role: string;
  summary: string;
  changed_clause_ids_json: string;
  clauses_snapshot_json: string;
  created_at: string;
}

function mapDealRow(row: DealRow): DealRoom {
  return {
    id: row.id,
    title: row.title,
    counterparty: row.counterparty,
    category: row.category,
    jurisdictions: JSON.parse(row.jurisdictions_json),
    posture: row.posture,
    executiveSummary: row.executive_summary,
    currentVersion: row.current_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapClauseRow(row: ClauseRow): Clause {
  return {
    id: row.id,
    dealId: row.deal_id,
    orderIndex: row.order_index,
    sectionNumber: row.section_number,
    title: row.title,
    originalText: row.original_text,
    currentText: row.current_text,
    severity: row.severity,
    status: row.status,
    riskSummary: row.risk_summary,
    detailedAnalysis: row.detailed_analysis,
    jurisdictions: JSON.parse(row.jurisdictions_json),
    mitigations: JSON.parse(row.mitigations_json),
    appliedMitigationLabel: row.applied_mitigation_label,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  };
}

function mapCommentRow(row: CommentRow): ClauseComment {
  return {
    id: row.id,
    dealId: row.deal_id,
    clauseId: row.clause_id,
    authorName: row.author_name,
    authorRole: row.author_role,
    authorColor: row.author_color,
    body: row.body,
    resolved: row.resolved === 1,
    createdAt: row.created_at,
  };
}

function mapVersionRow(row: VersionRow): VersionSnapshot {
  return {
    id: row.id,
    dealId: row.deal_id,
    versionNumber: row.version_number,
    authorName: row.author_name,
    authorRole: row.author_role,
    summary: row.summary,
    changedClauseIds: JSON.parse(row.changed_clause_ids_json),
    clausesSnapshot: JSON.parse(row.clauses_snapshot_json),
    createdAt: row.created_at,
  };
}

function createSqliteEngine(): StoreEngine {
  const require = createRequire(import.meta.url);
  const DatabaseCtor = require('better-sqlite3') as new (
    filename: string
  ) => SqliteDatabase;

  const defaultDataDir = process.env.VERCEL
    ? os.tmpdir()
    : path.resolve(process.cwd(), 'data');

  const dbPath = process.env.LEXVANGUARD_DB_PATH
    ? path.resolve(process.env.LEXVANGUARD_DB_PATH)
    : path.join(defaultDataDir, 'lexvanguard.db');

  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const db = new DatabaseCtor(dbPath);
  try {
    db.pragma('journal_mode = WAL');
  } catch {
    db.pragma('journal_mode = DELETE');
  }
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      counterparty TEXT NOT NULL,
      category TEXT NOT NULL,
      jurisdictions_json TEXT NOT NULL,
      posture TEXT NOT NULL,
      executive_summary TEXT NOT NULL,
      current_version TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS clauses (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      order_index INTEGER NOT NULL,
      section_number TEXT NOT NULL,
      title TEXT NOT NULL,
      original_text TEXT NOT NULL,
      current_text TEXT NOT NULL,
      severity TEXT NOT NULL,
      status TEXT NOT NULL,
      risk_summary TEXT NOT NULL,
      detailed_analysis TEXT NOT NULL,
      jurisdictions_json TEXT NOT NULL,
      mitigations_json TEXT NOT NULL,
      applied_mitigation_label TEXT,
      updated_by TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      clause_id TEXT NOT NULL REFERENCES clauses(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      author_color TEXT NOT NULL,
      body TEXT NOT NULL,
      resolved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS versions (
      id TEXT PRIMARY KEY,
      deal_id TEXT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
      version_number TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      summary TEXT NOT NULL,
      changed_clause_ids_json TEXT NOT NULL,
      clauses_snapshot_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM deals').get() as {
    cnt: number;
  };
  if (countRow.cnt === 0) {
    const insertDeal = db.prepare(`
      INSERT INTO deals (id, title, counterparty, category, jurisdictions_json, posture, executive_summary, current_version, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertClause = db.prepare(`
      INSERT INTO clauses (id, deal_id, order_index, section_number, title, original_text, current_text, severity, status, risk_summary, detailed_analysis, jurisdictions_json, mitigations_json, applied_mitigation_label, updated_by, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertComment = db.prepare(`
      INSERT INTO comments (id, deal_id, clause_id, author_name, author_role, author_color, body, resolved, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertVersion = db.prepare(`
      INSERT INTO versions (id, deal_id, version_number, author_name, author_role, summary, changed_clause_ids_json, clauses_snapshot_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const runSeed = db.transaction(() => {
      for (const bundle of SEEDED_DEALS) {
        const { deal, clauses, comments, versions } = bundle;
        insertDeal.run(
          deal.id,
          deal.title,
          deal.counterparty,
          deal.category,
          JSON.stringify(deal.jurisdictions),
          deal.posture,
          deal.executiveSummary,
          deal.currentVersion,
          deal.createdAt,
          deal.updatedAt
        );
        for (const c of clauses) {
          insertClause.run(
            c.id,
            c.dealId,
            c.orderIndex,
            c.sectionNumber,
            c.title,
            c.originalText,
            c.currentText,
            c.severity,
            c.status,
            c.riskSummary,
            c.detailedAnalysis,
            JSON.stringify(c.jurisdictions),
            JSON.stringify(c.mitigations),
            c.appliedMitigationLabel ?? null,
            c.updatedBy ?? null,
            c.updatedAt
          );
        }
        for (const m of comments) {
          insertComment.run(
            m.id,
            m.dealId,
            m.clauseId,
            m.authorName,
            m.authorRole,
            m.authorColor,
            m.body,
            m.resolved ? 1 : 0,
            m.createdAt
          );
        }
        for (const v of versions) {
          insertVersion.run(
            v.id,
            v.dealId,
            v.versionNumber,
            v.authorName,
            v.authorRole,
            v.summary,
            JSON.stringify(v.changedClauseIds),
            JSON.stringify(v.clausesSnapshot),
            v.createdAt
          );
        }
      }
    });

    runSeed();
  }

  function nextVersionLabel(dealId: string): string {
    const row = db
      .prepare('SELECT COUNT(*) as cnt FROM versions WHERE deal_id = ?')
      .get(dealId) as { cnt: number };
    return `v1.${row.cnt}`;
  }

  function getDealFullSqlite(dealId: string): DealRoomFull | null {
    const dealRow = db
      .prepare('SELECT * FROM deals WHERE id = ?')
      .get(dealId) as DealRow | undefined;
    if (!dealRow) return null;

    const clauseRows = db
      .prepare('SELECT * FROM clauses WHERE deal_id = ? ORDER BY order_index ASC')
      .all(dealId) as ClauseRow[];
    const commentRows = db
      .prepare('SELECT * FROM comments WHERE deal_id = ? ORDER BY created_at ASC')
      .all(dealId) as CommentRow[];
    const versionRows = db
      .prepare('SELECT * FROM versions WHERE deal_id = ? ORDER BY created_at ASC')
      .all(dealId) as VersionRow[];

    return {
      deal: mapDealRow(dealRow),
      clauses: clauseRows.map(mapClauseRow),
      comments: commentRows.map(mapCommentRow),
      versions: versionRows.map(mapVersionRow),
    };
  }

  return {
    listDeals() {
      const deals = db
        .prepare('SELECT * FROM deals ORDER BY updated_at DESC')
        .all() as DealRow[];
      const countStmt = db.prepare(
        'SELECT severity, COUNT(*) as cnt FROM clauses WHERE deal_id = ? GROUP BY severity'
      );

      return deals.map((row) => {
        const counts = countStmt.all(row.id) as Array<{
          severity: RiskSeverity;
          cnt: number;
        }>;
        let criticalCount = 0;
        let highCount = 0;
        let clauseCount = 0;
        for (const entry of counts) {
          clauseCount += entry.cnt;
          if (entry.severity === 'critical') criticalCount = entry.cnt;
          if (entry.severity === 'high') highCount = entry.cnt;
        }
        return {
          ...mapDealRow(row),
          criticalCount,
          highCount,
          clauseCount,
        };
      });
    },

    getDealFull: getDealFullSqlite,

    createDealWithClauses(params) {
      const insertDeal = db.prepare(`
        INSERT INTO deals (id, title, counterparty, category, jurisdictions_json, posture, executive_summary, current_version, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const insertClause = db.prepare(`
        INSERT INTO clauses (id, deal_id, order_index, section_number, title, original_text, current_text, severity, status, risk_summary, detailed_analysis, jurisdictions_json, mitigations_json, applied_mitigation_label, updated_by, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const insertVersion = db.prepare(`
        INSERT INTO versions (id, deal_id, version_number, author_name, author_role, summary, changed_clause_ids_json, clauses_snapshot_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const snapshot: VersionClauseSnapshot[] = params.clauses.map((c) => ({
        id: c.id,
        sectionNumber: c.sectionNumber,
        title: c.title,
        currentText: c.currentText,
        severity: c.severity,
        status: c.status,
      }));

      const versionId = `ver-${crypto.randomUUID().slice(0, 8)}`;

      const tx = db.transaction(() => {
        const d = params.deal;
        insertDeal.run(
          d.id,
          d.title,
          d.counterparty,
          d.category,
          JSON.stringify(d.jurisdictions),
          d.posture,
          d.executiveSummary,
          'v1.0',
          d.createdAt,
          d.updatedAt
        );

        for (const c of params.clauses) {
          insertClause.run(
            c.id,
            d.id,
            c.orderIndex,
            c.sectionNumber,
            c.title,
            c.originalText,
            c.currentText,
            c.severity,
            c.status,
            c.riskSummary,
            c.detailedAnalysis,
            JSON.stringify(c.jurisdictions),
            JSON.stringify(c.mitigations),
            c.appliedMitigationLabel ?? null,
            c.updatedBy ?? null,
            c.updatedAt
          );
        }

        insertVersion.run(
          versionId,
          d.id,
          'v1.0',
          params.authorName,
          params.authorRole,
          `Initial AI multi-jurisdictional contract intake (${params.clauses.length} clauses analyzed across ${d.jurisdictions.join(', ')}).`,
          JSON.stringify(params.clauses.map((c) => c.id)),
          JSON.stringify(snapshot),
          d.createdAt
        );
      });

      tx();
      return getDealFullSqlite(params.deal.id)!;
    },

    updateClauseAndRecordVersion(params) {
      const existingClauseRow = db
        .prepare('SELECT * FROM clauses WHERE id = ? AND deal_id = ?')
        .get(params.clauseId, params.dealId) as ClauseRow | undefined;
      if (!existingClauseRow) return null;

      const existingClause = mapClauseRow(existingClauseRow);
      const now = new Date().toISOString();

      const updatedText =
        params.newText !== undefined
          ? params.newText
          : existingClause.currentText;
      const updatedSeverity =
        params.newSeverity !== undefined
          ? params.newSeverity
          : existingClause.severity;
      const updatedStatus =
        params.newStatus !== undefined
          ? params.newStatus
          : existingClause.status;
      const updatedMitigationLabel =
        params.appliedMitigationLabel !== undefined
          ? params.appliedMitigationLabel
          : existingClause.appliedMitigationLabel ?? null;

      const updatedMitigations = params.extraMitigation
        ? [params.extraMitigation, ...existingClause.mitigations]
        : existingClause.mitigations;

      const versionNumber = nextVersionLabel(params.dealId);
      const versionId = `ver-${crypto.randomUUID().slice(0, 8)}`;

      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE clauses
           SET current_text = ?, severity = ?, status = ?, applied_mitigation_label = ?, mitigations_json = ?, updated_by = ?, updated_at = ?
           WHERE id = ? AND deal_id = ?`
        ).run(
          updatedText,
          updatedSeverity,
          updatedStatus,
          updatedMitigationLabel,
          JSON.stringify(updatedMitigations),
          params.authorName,
          now,
          params.clauseId,
          params.dealId
        );

        db.prepare(
          'UPDATE deals SET current_version = ?, updated_at = ? WHERE id = ?'
        ).run(versionNumber, now, params.dealId);

        const allClauses = (
          db
            .prepare(
              'SELECT * FROM clauses WHERE deal_id = ? ORDER BY order_index ASC'
            )
            .all(params.dealId) as ClauseRow[]
        ).map(mapClauseRow);

        const snapshot: VersionClauseSnapshot[] = allClauses.map((c) => ({
          id: c.id,
          sectionNumber: c.sectionNumber,
          title: c.title,
          currentText: c.currentText,
          severity: c.severity,
          status: c.status,
        }));

        db.prepare(
          `INSERT INTO versions (id, deal_id, version_number, author_name, author_role, summary, changed_clause_ids_json, clauses_snapshot_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          versionId,
          params.dealId,
          versionNumber,
          params.authorName,
          params.authorRole,
          params.summary,
          JSON.stringify([params.clauseId]),
          JSON.stringify(snapshot),
          now
        );
      });

      tx();

      const updatedClause = mapClauseRow(
        db
          .prepare('SELECT * FROM clauses WHERE id = ?')
          .get(params.clauseId) as ClauseRow
      );
      const createdVersion = mapVersionRow(
        db
          .prepare('SELECT * FROM versions WHERE id = ?')
          .get(versionId) as VersionRow
      );

      return {
        clause: updatedClause,
        version: createdVersion,
        currentVersion: versionNumber,
      };
    },

    restoreVersionSnapshot(params) {
      const versionRow = db
        .prepare('SELECT * FROM versions WHERE id = ? AND deal_id = ?')
        .get(params.targetVersionId, params.dealId) as VersionRow | undefined;
      if (!versionRow) return null;

      const targetVersion = mapVersionRow(versionRow);
      const now = new Date().toISOString();
      const nextVer = nextVersionLabel(params.dealId);
      const newVersionId = `ver-${crypto.randomUUID().slice(0, 8)}`;

      const tx = db.transaction(() => {
        const updateClauseStmt = db.prepare(
          `UPDATE clauses SET current_text = ?, severity = ?, status = ?, updated_by = ?, updated_at = ?
           WHERE id = ? AND deal_id = ?`
        );

        const changedIds: string[] = [];
        for (const snap of targetVersion.clausesSnapshot) {
          updateClauseStmt.run(
            snap.currentText,
            snap.severity,
            snap.status,
            params.authorName,
            now,
            snap.id,
            params.dealId
          );
          changedIds.push(snap.id);
        }

        db.prepare(
          'UPDATE deals SET current_version = ?, updated_at = ? WHERE id = ?'
        ).run(nextVer, now, params.dealId);

        db.prepare(
          `INSERT INTO versions (id, deal_id, version_number, author_name, author_role, summary, changed_clause_ids_json, clauses_snapshot_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          newVersionId,
          params.dealId,
          nextVer,
          params.authorName,
          params.authorRole,
          `Restored contract state from ${targetVersion.versionNumber}`,
          JSON.stringify(changedIds),
          JSON.stringify(targetVersion.clausesSnapshot),
          now
        );
      });

      tx();
      return getDealFullSqlite(params.dealId);
    },

    addClauseComment(params) {
      const clauseExists = db
        .prepare('SELECT 1 FROM clauses WHERE id = ? AND deal_id = ?')
        .get(params.clauseId, params.dealId);
      if (!clauseExists) return null;

      const existing = db
        .prepare('SELECT * FROM comments WHERE id = ?')
        .get(params.id) as CommentRow | undefined;
      if (existing) return mapCommentRow(existing);

      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO comments (id, deal_id, clause_id, author_name, author_role, author_color, body, resolved, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
      ).run(
        params.id,
        params.dealId,
        params.clauseId,
        params.authorName,
        params.authorRole,
        params.authorColor,
        params.body,
        now
      );

      return mapCommentRow(
        db
          .prepare('SELECT * FROM comments WHERE id = ?')
          .get(params.id) as CommentRow
      );
    },

    toggleCommentResolved(params) {
      const existing = db
        .prepare('SELECT * FROM comments WHERE id = ? AND deal_id = ?')
        .get(params.commentId, params.dealId) as CommentRow | undefined;
      if (!existing) return null;

      db.prepare(
        'UPDATE comments SET resolved = ? WHERE id = ? AND deal_id = ?'
      ).run(params.resolved ? 1 : 0, params.commentId, params.dealId);

      return mapCommentRow(
        db
          .prepare('SELECT * FROM comments WHERE id = ?')
          .get(params.commentId) as CommentRow
      );
    },

    deleteDeal(dealId) {
      const result = db.prepare('DELETE FROM deals WHERE id = ?').run(dealId);
      return result.changes > 0;
    },
  };
}

export function createJsonStoreEngine(jsonStorePath?: string): StoreEngine {
  const filePath =
    jsonStorePath ??
    process.env.LEXVANGUARD_JSON_PATH ??
    path.join(os.tmpdir(), 'lexvanguard-store.json');

  let state: Record<string, DealRoomFull> = {};

  function seedState(): Record<string, DealRoomFull> {
    const seeded: Record<string, DealRoomFull> = {};
    for (const bundle of SEEDED_DEALS) {
      seeded[bundle.deal.id] = structuredClone(bundle);
    }
    return seeded;
  }

  function load(): void {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw) as Record<string, DealRoomFull>;
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          state = parsed;
          return;
        }
      }
    } catch {
      // Fall back cleanly to seeded memory store if /tmp file is unreadable or corrupt
    }
    state = seedState();
    persist();
  }

  function persist(): void {
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, JSON.stringify(state), 'utf8');
    } catch {
      // Serverless memory stays active even if ephemeral disk write fails
    }
  }

  load();

  return {
    listDeals() {
      return Object.values(state)
        .sort((a, b) => b.deal.updatedAt.localeCompare(a.deal.updatedAt))
        .map((bundle) => {
          let criticalCount = 0;
          let highCount = 0;
          for (const c of bundle.clauses) {
            if (c.severity === 'critical') criticalCount += 1;
            if (c.severity === 'high') highCount += 1;
          }
          return {
            ...structuredClone(bundle.deal),
            criticalCount,
            highCount,
            clauseCount: bundle.clauses.length,
          };
        });
    },

    getDealFull(dealId) {
      const bundle = state[dealId];
      if (!bundle) return null;
      return {
        deal: structuredClone(bundle.deal),
        clauses: structuredClone(bundle.clauses).sort(
          (a, b) => a.orderIndex - b.orderIndex
        ),
        comments: structuredClone(bundle.comments).sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt)
        ),
        versions: structuredClone(bundle.versions).sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt)
        ),
      };
    },

    createDealWithClauses(params) {
      const snapshot: VersionClauseSnapshot[] = params.clauses.map((c) => ({
        id: c.id,
        sectionNumber: c.sectionNumber,
        title: c.title,
        currentText: c.currentText,
        severity: c.severity,
        status: c.status,
      }));

      const version: VersionSnapshot = {
        id: `ver-${crypto.randomUUID().slice(0, 8)}`,
        dealId: params.deal.id,
        versionNumber: 'v1.0',
        authorName: params.authorName,
        authorRole: params.authorRole,
        summary: `Initial AI multi-jurisdictional contract intake (${params.clauses.length} clauses analyzed across ${params.deal.jurisdictions.join(', ')}).`,
        changedClauseIds: params.clauses.map((c) => c.id),
        clausesSnapshot: snapshot,
        createdAt: params.deal.createdAt,
      };

      state[params.deal.id] = {
        deal: structuredClone({ ...params.deal, currentVersion: 'v1.0' }),
        clauses: structuredClone(params.clauses),
        comments: [],
        versions: [version],
      };
      persist();
      return this.getDealFull(params.deal.id)!;
    },

    updateClauseAndRecordVersion(params) {
      const bundle = state[params.dealId];
      if (!bundle) return null;

      const idx = bundle.clauses.findIndex((c) => c.id === params.clauseId);
      if (idx === -1) return null;

      const existingClause = bundle.clauses[idx];
      const now = new Date().toISOString();

      const updatedClause: Clause = {
        ...existingClause,
        currentText:
          params.newText !== undefined
            ? params.newText
            : existingClause.currentText,
        severity:
          params.newSeverity !== undefined
            ? params.newSeverity
            : existingClause.severity,
        status:
          params.newStatus !== undefined
            ? params.newStatus
            : existingClause.status,
        appliedMitigationLabel:
          params.appliedMitigationLabel !== undefined
            ? params.appliedMitigationLabel
            : existingClause.appliedMitigationLabel ?? null,
        mitigations: params.extraMitigation
          ? [structuredClone(params.extraMitigation), ...existingClause.mitigations]
          : existingClause.mitigations,
        updatedBy: params.authorName,
        updatedAt: now,
      };

      bundle.clauses[idx] = updatedClause;

      const versionNumber = `v1.${bundle.versions.length}`;
      bundle.deal.currentVersion = versionNumber;
      bundle.deal.updatedAt = now;

      const orderedClauses = [...bundle.clauses].sort(
        (a, b) => a.orderIndex - b.orderIndex
      );
      const snapshot: VersionClauseSnapshot[] = orderedClauses.map((c) => ({
        id: c.id,
        sectionNumber: c.sectionNumber,
        title: c.title,
        currentText: c.currentText,
        severity: c.severity,
        status: c.status,
      }));

      const version: VersionSnapshot = {
        id: `ver-${crypto.randomUUID().slice(0, 8)}`,
        dealId: params.dealId,
        versionNumber,
        authorName: params.authorName,
        authorRole: params.authorRole,
        summary: params.summary,
        changedClauseIds: [params.clauseId],
        clausesSnapshot: snapshot,
        createdAt: now,
      };

      bundle.versions.push(version);
      persist();

      return {
        clause: structuredClone(updatedClause),
        version: structuredClone(version),
        currentVersion: versionNumber,
      };
    },

    restoreVersionSnapshot(params) {
      const bundle = state[params.dealId];
      if (!bundle) return null;

      const targetVersion = bundle.versions.find(
        (v) => v.id === params.targetVersionId
      );
      if (!targetVersion) return null;

      const now = new Date().toISOString();
      const nextVer = `v1.${bundle.versions.length}`;
      const changedIds: string[] = [];

      for (const snap of targetVersion.clausesSnapshot) {
        const clause = bundle.clauses.find((c) => c.id === snap.id);
        if (clause) {
          clause.currentText = snap.currentText;
          clause.severity = snap.severity;
          clause.status = snap.status;
          clause.updatedBy = params.authorName;
          clause.updatedAt = now;
          changedIds.push(snap.id);
        }
      }

      bundle.deal.currentVersion = nextVer;
      bundle.deal.updatedAt = now;

      bundle.versions.push({
        id: `ver-${crypto.randomUUID().slice(0, 8)}`,
        dealId: params.dealId,
        versionNumber: nextVer,
        authorName: params.authorName,
        authorRole: params.authorRole,
        summary: `Restored contract state from ${targetVersion.versionNumber}`,
        changedClauseIds: changedIds,
        clausesSnapshot: structuredClone(targetVersion.clausesSnapshot),
        createdAt: now,
      });

      persist();
      return this.getDealFull(params.dealId);
    },

    addClauseComment(params) {
      const bundle = state[params.dealId];
      if (!bundle) return null;

      const clauseExists = bundle.clauses.some((c) => c.id === params.clauseId);
      if (!clauseExists) return null;

      const existing = bundle.comments.find((c) => c.id === params.id);
      if (existing) return structuredClone(existing);

      const comment: ClauseComment = {
        id: params.id,
        dealId: params.dealId,
        clauseId: params.clauseId,
        authorName: params.authorName,
        authorRole: params.authorRole,
        authorColor: params.authorColor,
        body: params.body,
        resolved: false,
        createdAt: new Date().toISOString(),
      };

      bundle.comments.push(comment);
      persist();
      return structuredClone(comment);
    },

    toggleCommentResolved(params) {
      const bundle = state[params.dealId];
      if (!bundle) return null;

      const comment = bundle.comments.find((c) => c.id === params.commentId);
      if (!comment) return null;

      comment.resolved = params.resolved;
      persist();
      return structuredClone(comment);
    },

    deleteDeal(dealId) {
      if (!(dealId in state)) return false;
      delete state[dealId];
      persist();
      return true;
    },
  };
}

function initStoreEngine(): StoreEngine {
  const preferJson =
    Boolean(process.env.VERCEL) ||
    process.env.LEXVANGUARD_STORAGE_MODE === 'json';

  if (preferJson) {
    return createJsonStoreEngine();
  }

  try {
    return createSqliteEngine();
  } catch (err) {
    console.warn(
      'SQLite initialization unavailable; falling back to pure-JS store:',
      err instanceof Error ? err.message : err
    );
    return createJsonStoreEngine();
  }
}

const engine = initStoreEngine();

export const listDeals = engine.listDeals.bind(engine);
export const getDealFull = engine.getDealFull.bind(engine);
export const createDealWithClauses = engine.createDealWithClauses.bind(engine);
export const updateClauseAndRecordVersion =
  engine.updateClauseAndRecordVersion.bind(engine);
export const restoreVersionSnapshot =
  engine.restoreVersionSnapshot.bind(engine);
export const addClauseComment = engine.addClauseComment.bind(engine);
export const toggleCommentResolved = engine.toggleCommentResolved.bind(engine);
export const deleteDeal = engine.deleteDeal.bind(engine);
