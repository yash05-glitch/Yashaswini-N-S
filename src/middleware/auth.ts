import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_SECRET;
}

export interface SessionUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: 'farmer' | 'lab_admin' | 'super_admin';
  language: 'en' | 'kn';
  isDemo: boolean;
}

export interface AuthRequest extends Request {
  authUser?: SessionUser;
}

export function createSignedToken(payload: { uid: string; role: string; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `sc.${encoded}.${sig}`;
}

export function verifySignedToken(token: string): { uid: string; role: string; exp: number } | null {
  if (!token.startsWith('sc.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      uid: string;
      role: string;
      exp: number;
    };
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, originalHex] = storedHash.split(':');
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

const INITIAL_SUPER_ADMIN_EMAIL = 'yashaswinisrinivas2005@gmail.com';

export async function getOrCreateFirebaseUser(params: {
  uid: string;
  email: string;
  fullName?: string;
  requestedRole?: 'farmer' | 'lab_admin';
}): Promise<SessionUser> {
  const { uid, email, fullName, requestedRole } = params;
  const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);

  if (existing.length > 0) {
    const u = existing[0];
    return {
      id: u.id,
      uid: u.uid,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone,
      role: u.role as SessionUser['role'],
      language: (u.language === 'kn' ? 'kn' : 'en'),
      isDemo: u.isDemo,
    };
  }

  const assignedRole: SessionUser['role'] =
    email.toLowerCase() === INITIAL_SUPER_ADMIN_EMAIL.toLowerCase()
      ? 'super_admin'
      : requestedRole === 'lab_admin'
        ? 'lab_admin'
        : 'farmer';

  const inserted = await db
    .insert(users)
    .values({
      uid,
      email,
      fullName: fullName || email.split('@')[0] || 'SoilCare User',
      role: assignedRole,
      language: 'en',
      isDemo: false,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email },
    })
    .returning();

  const u = inserted[0];
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    role: u.role as SessionUser['role'],
    language: (u.language === 'kn' ? 'kn' : 'en'),
    isDemo: u.isDemo,
  };
}

async function resolveAuthUser(req: AuthRequest): Promise<SessionUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  // 1. Check SoilCare HMAC session token (email/password or demo presentation accounts)
  const localSession = verifySignedToken(token);
  if (localSession) {
    const found = await db
      .select()
      .from(users)
      .where(eq(users.uid, localSession.uid))
      .limit(1);
    if (found.length === 0) return null;
    const u = found[0];
    return {
      id: u.id,
      uid: u.uid,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone,
      role: u.role as SessionUser['role'],
      language: u.language === 'kn' ? 'kn' : 'en',
      isDemo: u.isDemo,
    };
  }

  // 2. Check Firebase ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return await getOrCreateFirebaseUser({
      uid: decoded.uid,
      email: decoded.email || `${decoded.uid}@soilcare.local`,
      fullName: decoded.name || decoded.email?.split('@')[0] || 'SoilCare User',
    });
  } catch {
    return null;
  }
}

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  try {
    const user = await resolveAuthUser(req);
    if (user) {
      req.authUser = user;
    }
  } catch (err) {
    console.error('Optional auth check failed:', err);
  }
  next();
};

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await resolveAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized: Please sign in to continue.' });
    }
    req.authUser = user;
    next();
  } catch (err) {
    console.error('Auth verification failed:', err);
    return res.status(401).json({ error: 'Unauthorized: Invalid session token.' });
  }
};

export const requireRole = (...allowedRoles: SessionUser['role'][]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      return res.status(401).json({ error: 'Unauthorized: Authentication required.' });
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      return res.status(403).json({
        error: `Forbidden: This action requires ${allowedRoles.join(' or ')} permissions.`,
      });
    }
    next();
  };
};
