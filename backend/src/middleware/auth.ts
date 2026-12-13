import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../utils/AppError';
import { AuthPayload, UserRole } from '../types/express';

interface JwtClaims {
  sub: string;
  email: string;
  role: UserRole;
}

/**
 * Verifies the Bearer JWT in the Authorization header and attaches `req.user`.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError('Authentication required', 401));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(new AppError('Authentication required', 401));
    return;
  }

  try {
    const secret = process.env.JWT_SECRET || 'dev-only-change-in-production-secret';
    const decoded = jwt.verify(token, secret) as JwtClaims;
    req.user = {
      userId: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
    next();
  } catch {
    next(new AppError('Invalid or expired token', 401));
  }
}

/**
 * Restricts route access to users holding one of the permitted roles.
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError('Insufficient permissions for this action', 403));
      return;
    }
    next();
  };
}
