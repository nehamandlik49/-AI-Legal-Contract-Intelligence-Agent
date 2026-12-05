import assert from 'node:assert/strict';
import test from 'node:test';
import {
  issueSessionToken,
  normalizeRoleId,
  verifySessionToken,
} from '../src/server/auth.ts';
import { extractTextFromBuffer } from '../src/server/documentParser.ts';

test('issueSessionToken and verifySessionToken round-trip claims and RBAC permissions', () => {
  const { token } = issueSessionToken({
    clientId: 'rev-123',
    name: 'Arjun Mehta',
    roleId: 'privacy_counsel',
  });
  const claims = verifySessionToken(token);
  assert.ok(claims);
  assert.equal(claims.name, 'Arjun Mehta');
  assert.equal(claims.roleId, 'privacy_counsel');
  assert.equal(claims.permissions.canEditClauses, true);
  assert.equal(claims.permissions.canDeleteDeal, false);
});

test('verifySessionToken rejects tampered signatures and malformed tokens', () => {
  const { token } = issueSessionToken({
    clientId: 'rev-123',
    name: 'Arjun Mehta',
    roleId: 'lead_counsel',
  });
  const tampered = `${token.slice(0, -4)}AAAA`;
  assert.equal(verifySessionToken(tampered), null);
  assert.equal(verifySessionToken('not-a-valid-token'), null);
});

test('normalizeRoleId enforces observer restrictions and defaults invalid roles safely', () => {
  assert.equal(normalizeRoleId('observer'), 'observer');
  assert.equal(normalizeRoleId('unknown_admin_hack'), 'lead_counsel');
  const { claims } = issueSessionToken({
    clientId: 'obs-1',
    name: 'External Auditor',
    roleId: 'observer',
  });
  assert.equal(claims.permissions.canEditClauses, false);
  assert.equal(claims.permissions.canRestoreVersion, false);
  assert.equal(claims.permissions.canComment, true);
});

test('extractTextFromBuffer parses .txt and .md contract files cleanly', async () => {
  const parsed = await extractTextFromBuffer({
    originalname: 'saas-agreement.md',
    buffer: Buffer.from('# Master Services Agreement\nSection 1.1 Scope.', 'utf8'),
  });
  assert.equal(parsed.filename, 'saas-agreement.md');
  assert.match(parsed.text, /Master Services Agreement/);
});

test('extractTextFromBuffer rejects unsupported extensions and empty files', async () => {
  await assert.rejects(
    () =>
      extractTextFromBuffer({
        originalname: 'payload.exe',
        buffer: Buffer.from('MZ', 'utf8'),
      }),
    /Unsupported file format/
  );
  await assert.rejects(
    () =>
      extractTextFromBuffer({
        originalname: 'empty.txt',
        buffer: Buffer.alloc(0),
      }),
    /empty/
  );
});
