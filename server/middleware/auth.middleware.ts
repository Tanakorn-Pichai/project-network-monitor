import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../config/prisma';

declare global { namespace Express { interface Request { authUser?: { id: string; role: 'Admin' | 'User'; email: string } } } }
export async function authenticateToken(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.fba_token;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string; role: 'Admin' | 'User'; email: string };
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, role: true, email: true, status: true } });
    if (!user || user.status !== 'active') return res.status(401).json({ error: 'Invalid or inactive session' });
    req.authUser = { id: user.id, role: user.role, email: user.email };
    next();
  } catch { return res.status(401).json({ error: 'Invalid or expired session' }); }
}
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.authUser?.role !== 'Admin') return res.status(403).json({ error: 'Admin permission required' });
  next();
}
export function requireSelfOrAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.authUser?.role === 'Admin' || req.authUser?.id === req.params.id || req.authUser?.id === req.params.userId) return next();
  return res.status(403).json({ error: 'You may only manage your own settings' });
}
