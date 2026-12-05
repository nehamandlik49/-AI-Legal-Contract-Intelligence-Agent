import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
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

const DEFAULT_DATA_DIR = process.env.VERCEL
  ? os.tmpdir()
  : path.resolve(process.cwd(), 'data');

const DB_PATH = process.env.LEXVANGUARD_DB_PATH
  ? path.resolve(process.env.LEXVANGUARD_DB_PATH)
  : path.join(DEFAULT_DATA_DIR, 'lexvanguard.db');
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const db = new Database(DB_PATH);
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

function seedIfEmpty(): void {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM deals').get() as {
    cnt: number;
  };
  if (countRow.cnt > 0) return;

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

seedIfEmpty();

export function listDeals(): Array<
  DealRoom & { criticalCount: number; highCount: number; clauseCount: number }
> {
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
}

export function getDealFull(dealId: string): DealRoomFull | null {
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

export function createDealWithClauses(params: {
  deal: DealRoom;
  clauses: Clause[];
  authorName: string;
  authorRole: string;
}): DealRoomFull {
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
  return getDealFull(params.deal.id)!;
}

function nextVersionLabel(dealId: string): string {
  const row = db
    .prepare('SELECT COUNT(*) as cnt FROM versions WHERE deal_id = ?')
    .get(dealId) as { cnt: number };
  return `v1.${row.cnt}`;
}

export function updateClauseAndRecordVersion(params: {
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
}): { clause: Clause; version: VersionSnapshot; currentVersion: string } | null {
  const existingClauseRow = db
    .prepare('SELECT * FROM clauses WHERE id = ? AND deal_id = ?')
    .get(params.clauseId, params.dealId) as ClauseRow | undefined;
  if (!existingClauseRow) return null;

  const existingClause = mapClauseRow(existingClauseRow);
  const now = new Date().toISOString();

  const updatedText =
    params.newText !== undefined ? params.newText : existingClause.currentText;
  const updatedSeverity =
    params.newSeverity !== undefined
      ? params.newSeverity
      : existingClause.severity;
  const updatedStatus =
    params.newStatus !== undefined ? params.newStatus : existingClause.status;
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
    db.prepare('SELECT * FROM versions WHERE id = ?').get(versionId) as VersionRow
  );

  return {
    clause: updatedClause,
    version: createdVersion,
    currentVersion: versionNumber,
  };
}

export function restoreVersionSnapshot(params: {
  dealId: string;
  targetVersionId: string;
  authorName: string;
  authorRole: string;
}): DealRoomFull | null {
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
  return getDealFull(params.dealId);
}

export function addClauseComment(params: {
  id: string;
  dealId: string;
  clauseId: string;
  authorName: string;
  authorRole: string;
  authorColor: string;
  body: string;
}): ClauseComment | null {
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
    db.prepare('SELECT * FROM comments WHERE id = ?').get(params.id) as CommentRow
  );
}

export function toggleCommentResolved(params: {
  dealId: string;
  commentId: string;
  resolved: boolean;
}): ClauseComment | null {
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
}

export function deleteDeal(dealId: string): boolean {
  const result = db.prepare('DELETE FROM deals WHERE id = ?').run(dealId);
  return result.changes > 0;
}

