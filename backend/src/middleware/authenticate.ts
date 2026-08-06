import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../config/database';

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as { sub: string };

    const { data, error } = await db
      .from('users')
      .select('id, email, username')
      .eq('id', payload.sub)
      .single();

    if (error || !data) return res.status(401).json({ error: 'User not found' });

    req.user = data;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}
