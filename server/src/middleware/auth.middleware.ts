import { Request, Response, NextFunction } from 'express';
import supabase from '../config/supabase';

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: { message: 'Missing or malformed Authorization header' } });
    return;
  }

  const token = authHeader.slice(7); // strip "Bearer "

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    res.status(401).json({ error: { message: 'Invalid or expired token' } });
    return;
  }

  req.userId = data.user.id;
  next();
}
