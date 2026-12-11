import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';
import { logAudit } from './utils/securityHelpers.ts';

const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32).toString('hex');
export const SESSION_TTL_MS = 4 * 60 * 60 * 1000;

function getSigningKey(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
    ? process.env.SESSION_SECRET.trim()
    : EPHEMERAL_FALLBACK_KEY;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derived.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derived, originalBuf);
}

export function verifyPlainSecretConstantTime(input: string, secret: string): boolean {
  const hashA = crypto.createHash('sha256').update(input).digest();
  const hashB = crypto.createHash('sha256').update(secret).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export interface TokenPayload {
  jti: string;
  uid: number;
  role: 'admin' | 'shop_owner' | 'customer';
  exp: number;
}

export function signToken(uid: number, role: 'admin' | 'shop_owner' | 'customer'): string {
  const jti = crypto.randomUUID();
  const exp = Date.now() + SESSION_TTL_MS;
  const expiresAtIso = new Date(exp).toISOString();

  db.prepare(
    `INSERT INTO auth_sessions (jti, user_id, role, expires_at)
     VALUES (?, ?, ?, ?)`
  ).run(jti, uid, role, expiresAtIso);

  const payload: TokenPayload = {
    jti,
    uid,
    role,
    exp,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function revokeSessionByJti(jti: string): void {
  db.prepare(
    `UPDATE auth_sessions
     SET revoked_at = datetime('now')
     WHERE jti = ? AND revoked_at IS NULL`
  ).run(jti);
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSigningKey()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (
      !decoded ||
      typeof decoded.jti !== 'string' ||
      typeof decoded.uid !== 'number' ||
      typeof decoded.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  role: 'admin' | 'shop_owner' | 'customer';
  shop_id: number | null;
  beneficiary_id: number | null;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
      authSessionJti?: string;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token' });
    return;
  }

  const session = db
    .prepare(
      `SELECT id, user_id, role, expires_at, revoked_at
       FROM auth_sessions
       WHERE jti = ?`
    )
    .get(payload.jti) as
    | { id: number; user_id: number; role: string; expires_at: string; revoked_at: string | null }
    | undefined;

  if (!session || session.revoked_at !== null || session.user_id !== payload.uid || session.role !== payload.role) {
    res.status(401).json({ error: 'Session has been revoked or invalidated. Please sign in again.' });
    return;
  }

  const expTime = new Date(session.expires_at).getTime();
  if (!Number.isFinite(expTime) || Date.now() > expTime) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }

  const user = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.shop_id,
              COALESCE(u.status, 'active') AS status,
              b.id AS beneficiary_id
       FROM users u
       LEFT JOIN beneficiaries b ON b.user_id = u.id
       WHERE u.id = ?`
    )
    .get(payload.uid) as (AuthUser & { status?: string }) | undefined;

  if (!user) {
    res.status(401).json({ error: 'User account not found' });
    return;
  }

  if (user.role === 'shop_owner' && user.status === 'inactive') {
    res.status(403).json({
      error: 'Your shop owner account has been deactivated by District Administration. Please contact the Administrator.',
    });
    return;
  }

  req.authUser = {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    phone: user.phone,
    role: user.role,
    shop_id: user.shop_id,
    beneficiary_id: user.beneficiary_id,
  };
  req.authSessionJti = payload.jti;
  next();
}

export function requireRole(...roles: Array<'admin' | 'shop_owner' | 'customer'>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      logAudit({
        actorUserId: req.authUser.id,
        actorRole: req.authUser.role,
        actorName: req.authUser.full_name,
        action: 'RBAC_ACCESS_DENIED',
        targetType: 'route',
        targetId: req.originalUrl,
        details: `Role "${req.authUser.role}" attempted restricted access requiring [${roles.join(', ')}].`,
      });
      res.status(403).json({ error: 'Insufficient permissions for this action' });
      return;
    }
    next();
  };
}
