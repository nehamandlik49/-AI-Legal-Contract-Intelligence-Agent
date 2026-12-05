import assert from 'node:assert/strict';
import test from 'node:test';
import type { Clause, ClauseComment, DealRoom } from '../src/types/contract.ts';
import {
  buildCleanAgreementText,
  buildRedlineMarkdownReport,
  buildRedlineWordHtml,
  computeWordDiff,
} from '../src/utils/redline.ts';

const sampleDeal: DealRoom = {
  id: 'deal-test-1',
  title: 'Test Cross-Border MSA',
  counterparty: 'Acme India Pvt. Ltd.',
  category: 'Enterprise SaaS',
  jurisdictions: ['US', 'EU', 'UK', 'India'],
  posture: 'buyer_protective',
  executiveSummary: 'Executive brief for testing.',
  currentVersion: 'v1.1',
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

const sampleClause: Clause = {
  id: 'cl-1',
  dealId: 'deal-test-1',
  orderIndex: 1,
  sectionNumber: '4.1',
  title: 'Liability Cap',
  originalText: 'Liability is capped at three months fees.',
  currentText: 'Liability is capped at twelve months fees.',
  severity: 'low',
  status: 'mitigated',
  riskSummary: 'Cap raised to 12 months.',
  detailedAnalysis: 'Aligned with market standard.',
  jurisdictions: [
    {
      jurisdiction: 'India',
      status: 'compliant',
      statuteRef: 'Indian Contract Act §73',
      finding: 'Reasonable mutual limitation.',
      requiredAction: 'None.',
    },
  ],
  mitigations: [],
  updatedBy: 'Test Counsel',
  updatedAt: '2026-12-05T00:00:00.000Z',
};

test('computeWordDiff highlights deleted and inserted words', () => {
  const diff = computeWordDiff(
    'Vendor liability is capped at three months.',
    'Vendor liability is capped at twelve months.'
  );
  assert.ok(diff.some((d) => d.removed && d.value.includes('three')));
  assert.ok(diff.some((d) => d.added && d.value.includes('twelve')));
});

test('buildCleanAgreementText formats deal metadata and current clause wording', () => {
  const clean = buildCleanAgreementText(sampleDeal, [sampleClause]);
  assert.match(clean, /Test Cross-Border MSA/);
  assert.match(clean, /Section 4\.1 — Liability Cap/);
  assert.match(clean, /capped at twelve months fees/);
});

test('buildRedlineMarkdownReport includes inline diff and India statute findings', () => {
  const comment: ClauseComment = {
    id: 'cmt-1',
    dealId: 'deal-test-1',
    clauseId: 'cl-1',
    authorName: 'Priya Nair',
    authorRole: 'India Counsel',
    authorColor: '#1E3A8A',
    body: 'Confirmed under ICA §73.',
    resolved: false,
    createdAt: '2026-12-05T00:00:00.000Z',
  };
  const md = buildRedlineMarkdownReport(sampleDeal, [sampleClause], [comment]);
  assert.match(md, /~~three~~/);
  assert.match(md, /\*\*twelve\*\*/);
  assert.match(md, /Indian Contract Act §73/);
  assert.match(md, /Priya Nair/);
});

test('buildRedlineWordHtml escapes untrusted HTML characters', () => {
  const xssClause: Clause = {
    ...sampleClause,
    currentText: 'Clause with <script>alert(1)</script> injection.',
  };
  const html = buildRedlineWordHtml(sampleDeal, [xssClause], []);
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});
