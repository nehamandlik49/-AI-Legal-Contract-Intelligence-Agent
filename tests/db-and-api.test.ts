import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lexvanguard-test-'));
process.env.LEXVANGUARD_DB_PATH = path.join(tempDir, 'test.db');

const { createApiApp } = await import('../src/server/app.ts');
const {
  addClauseComment,
  createDealWithClauses,
  getDealFull,
  listDeals,
  restoreVersionSnapshot,
  toggleCommentResolved,
  updateClauseAndRecordVersion,
} = await import('../src/server/db.ts');

let server: http.Server;
let baseUrl = '';

test.before(async () => {
  const app = createApiApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('seeded SQLite database includes US, EU, UK, and India cross-border deal rooms', () => {
  const deals = listDeals();
  assert.ok(deals.length >= 2);
  const atlas = deals.find((d) => d.id === 'deal-atlas-saas-2026');
  assert.ok(atlas);
  assert.deepEqual(atlas.jurisdictions, ['US', 'EU', 'UK', 'India']);
  assert.ok(atlas.clauseCount >= 6);
});

test('updateClauseAndRecordVersion increments deal version and records immutable snapshot', () => {
  const updated = updateClauseAndRecordVersion({
    dealId: 'deal-atlas-saas-2026',
    clauseId: 'cl-atlas-2',
    newText: 'Customer retains exclusive ownership; zero AI training allowed.',
    newSeverity: 'low',
    newStatus: 'mitigated',
    appliedMitigationLabel: 'Zero-Training Mandate',
    authorName: 'Sarah Chen',
    authorRole: 'Lead Cross-Border Counsel',
    summary: 'Applied strict zero-training mandate to Section 4.3',
  });
  assert.ok(updated);
  assert.equal(updated.currentVersion, 'v1.2');
  assert.equal(updated.clause.status, 'mitigated');

  const full = getDealFull('deal-atlas-saas-2026');
  assert.ok(full);
  assert.equal(full.versions.length, 3);
});

test('restoreVersionSnapshot creates a forward checkpoint without erasing audit history', () => {
  const before = getDealFull('deal-atlas-saas-2026')!;
  const v10 = before.versions.find((v) => v.versionNumber === 'v1.0')!;
  const restored = restoreVersionSnapshot({
    dealId: 'deal-atlas-saas-2026',
    targetVersionId: v10.id,
    authorName: 'Elena Vance',
    authorRole: 'Lead Cross-Border Counsel',
  });
  assert.ok(restored);
  assert.equal(restored.deal.currentVersion, 'v1.3');
  assert.equal(restored.versions.length, 4);
  const cl2 = restored.clauses.find((c) => c.id === 'cl-atlas-2')!;
  assert.equal(cl2.status, 'pending');
});

test('addClauseComment is idempotent and toggleCommentResolved persists state', () => {
  const first = addClauseComment({
    id: 'cmt-idemp-1',
    dealId: 'deal-atlas-saas-2026',
    clauseId: 'cl-atlas-4',
    authorName: 'Priya Nair',
    authorRole: 'India Counsel',
    authorColor: '#0F766E',
    body: 'Check India Contract Act §74 liquidated damages exposure.',
  });
  const duplicate = addClauseComment({
    id: 'cmt-idemp-1',
    dealId: 'deal-atlas-saas-2026',
    clauseId: 'cl-atlas-4',
    authorName: 'Priya Nair',
    authorRole: 'India Counsel',
    authorColor: '#0F766E',
    body: 'Should not duplicate.',
  });
  assert.ok(first && duplicate);
  assert.equal(duplicate.body, first.body);

  const resolved = toggleCommentResolved({
    dealId: 'deal-atlas-saas-2026',
    commentId: 'cmt-idemp-1',
    resolved: true,
  });
  assert.ok(resolved);
  assert.equal(resolved.resolved, true);
});

test('API enforces 401 without session token and 403 for Read-Only Observer mutations', async () => {
  const unauthRes = await fetch(
    `${baseUrl}/api/deals/deal-atlas-saas-2026/clauses/cl-atlas-4`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newStatus: 'accepted' }),
    }
  );
  assert.equal(unauthRes.status, 401);

  const sessionRes = await fetch(`${baseUrl}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientId: 'obs-test',
      name: 'Audit Observer',
      roleId: 'observer',
    }),
  });
  assert.equal(sessionRes.status, 200);
  const { token } = (await sessionRes.json()) as { token: string };

  const editRes = await fetch(
    `${baseUrl}/api/deals/deal-atlas-saas-2026/clauses/cl-atlas-4`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ newStatus: 'accepted' }),
    }
  );
  assert.equal(editRes.status, 403);

  const delRes = await fetch(`${baseUrl}/api/deals/deal-atlas-saas-2026`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 403);
});

test('API health, 404 handling, and Lead Counsel clause update + delete lifecycle work end-to-end', async () => {
  const health = await fetch(`${baseUrl}/api/health`);
  assert.equal(health.status, 200);

  const missing = await fetch(`${baseUrl}/api/deals/deal-does-not-exist`);
  assert.equal(missing.status, 404);

  const sessionRes = await fetch(`${baseUrl}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      clientId: 'lead-test',
      name: 'Lead Counsel',
      roleId: 'lead_counsel',
    }),
  });
  const { token } = (await sessionRes.json()) as { token: string };

  const tempDeal = createDealWithClauses({
    deal: {
      id: 'deal-temp-api',
      title: 'Temp API Test Deal',
      counterparty: 'Test Corp',
      category: 'Commercial & IP',
      jurisdictions: ['US', 'India'],
      posture: 'balanced',
      executiveSummary: 'Temp test.',
      currentVersion: 'v1.0',
      createdAt: '2026-12-05T00:00:00.000Z',
      updatedAt: '2026-12-05T00:00:00.000Z',
    },
    clauses: [
      {
        id: 'cl-temp-1',
        dealId: 'deal-temp-api',
        orderIndex: 1,
        sectionNumber: '1.1',
        title: 'Arbitration',
        originalText: 'Original text.',
        currentText: 'Original text.',
        severity: 'medium',
        status: 'pending',
        riskSummary: 'Needs SIAC seat.',
        detailedAnalysis: 'India CPC 44A note.',
        jurisdictions: [],
        mitigations: [],
        updatedAt: '2026-12-05T00:00:00.000Z',
      },
    ],
    authorName: 'Lead Counsel',
    authorRole: 'Lead Cross-Border Counsel',
  });
  assert.equal(tempDeal.deal.id, 'deal-temp-api');

  const patchRes = await fetch(
    `${baseUrl}/api/deals/deal-temp-api/clauses/cl-temp-1`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        newText: 'SIAC Arbitration seated in Singapore.',
        newStatus: 'mitigated',
        newSeverity: 'clear',
        summary: 'Adopted SIAC seat',
      }),
    }
  );
  assert.equal(patchRes.status, 200);

  const delRes = await fetch(`${baseUrl}/api/deals/deal-temp-api`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(delRes.status, 200);
});
