import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import type { AuthPayload, TokenClaims, User, UserRole } from './types';
import { db } from './db';
import { JWT_SECRET, JWT_EXPIRES_IN } from './config';

const BCRYPT_COST = 12;
const ISSUER = 'creatorops-api';
const AUDIENCE = 'creatorops-web';

// Compared against when the email is unknown, so a login for a missing account
// takes as long as one with a wrong password (no account enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-placeholder', BCRYPT_COST);

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

export const hashPassword = (password: string): Promise<string> => bcrypt.hash(password, BCRYPT_COST);

export const verifyPassword = (password: string, hash: string | undefined): Promise<boolean> =>
  bcrypt.compare(password, hash || DUMMY_HASH).then(ok => ok && Boolean(hash));

export const generateToken = (user: User): string => {
  const claims: Omit<TokenClaims, 'sub'> = { agencyId: user.agencyId, ver: user.tokenVersion ?? 0 };
  return jwt.sign(claims, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    subject: user.id,
    issuer: ISSUER,
    audience: AUDIENCE,
  });
};

/** Returns the current user for a token, or null if the token is invalid, expired or revoked. */
export const userFromToken = (token: string): User | null => {
  let claims: TokenClaims;
  try {
    claims = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE }) as TokenClaims;
  } catch {
    return null;
  }
  const user = db.findUserById(claims.sub);
  if (!user || user.agencyId !== claims.agencyId || (user.tokenVersion ?? 0) !== claims.ver) return null;
  if (!db.findAgencyById(user.agencyId)) return null;
  return user;
};

export const toPublicUser = (u: User) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  avatarUrl: u.avatarUrl,
  agencyId: u.agencyId,
});

export const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const user = token ? userFromToken(token) : null;
  if (!user) {
    res.status(401).json({ error: 'Your session has ended. Sign in again.' });
    return;
  }
  req.user = { userId: user.id, agencyId: user.agencyId, role: user.role, email: user.email, name: user.name };
  next();
};

export const requireRole =
  (...roles: UserRole[]) =>
  (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Your role does not allow this change' });
      return;
    }
    next();
  };

export const requireOwnerOrManager = requireRole('owner', 'manager');
export const requireOwner = requireRole('owner');
