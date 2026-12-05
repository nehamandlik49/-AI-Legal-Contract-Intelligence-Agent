import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  type CounselRoleId,
  ROLE_DEFINITIONS,
  type RolePermissions,
} from '../types/contract.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  if (process.env.SESSION_SECRET) {
    return process.env.SESSION_SECRET;
  }
  if (process.env.VERCEL) {
    const scope =
      process.env.VERCEL_PROJECT_PRODUCTION_URL ||
      process.env.VERCEL_URL ||
      'lexvanguard-vercel';
    const entropy = process.env.GEMINI_API_KEY || 'lexvanguard-session-salt';
    return crypto
      .createHash('sha256')
      .update(`${scope}:${entropy}:lexvanguard-v1`)
      .digest('hex');
  }
  return EPHEMERAL_SECRET;
}

export interface SessionClaims {
  clientId: string;
  name: string;
  roleId: CounselRoleId;
  roleLabel: string;
  permissions: RolePermissions;
  exp: number;
}

const VALID_ROLES = new Set<CounselRoleId>([
  'lead_counsel',
  'privacy_counsel',
  'commercial_counsel',
  'observer',
]);

export function normalizeRoleId(input?: string): CounselRoleId {
  if (input && VALID_ROLES.has(input as CounselRoleId)) {
    return input as CounselRoleId;
  }
  return 'lead_counsel';
}

export function issueSessionToken(params: {
  clientId: string;
  name: string;
  roleId?: string;
}): { token: string; claims: SessionClaims } {
  const roleId = normalizeRoleId(params.roleId);
  const roleDef = ROLE_DEFINITIONS[roleId];
  const claims: SessionClaims = {
    clientId: params.clientId.slice(0, 64),
    name: params.name.trim().slice(0, 60) || 'Lead Counsel',
    roleId,
    roleLabel: roleDef.label,
    permissions: roleDef.permissions,
    exp: Date.now() + 1000 * 60 * 60 * 24,
  };

  const payloadB64 = Buffer.from(JSON.stringify(claims), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');

  return {
    token: `${payloadB64}.${sig}`,
    claims,
  };
}

export function verifySessionToken(token: string): SessionClaims | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as SessionClaims;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    if (!VALID_ROLES.has(parsed.roleId)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  sessionClaims?: SessionClaims;
}

export function requireSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication session token required (Bearer header).',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const claims = verifySessionToken(token);
  if (!claims) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }

  req.sessionClaims = claims;
  next();
}

export function requirePermission(permission: keyof RolePermissions) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    const claims = req.sessionClaims;
    if (!claims) {
      res.status(401).json({ error: 'Session authentication required.' });
      return;
    }
    if (!claims.permissions[permission]) {
      res.status(403).json({
        error: `Role "${claims.roleLabel}" does not have permission (${permission}).`,
      });
      return;
    }
    next();
  };
}
