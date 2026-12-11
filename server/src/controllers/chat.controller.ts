import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as chatService from '../services/chat.service';
import { ValidationError } from '../types/errors';

const askSchema = z.object({
  question: z
    .string()
    .min(1, 'Question cannot be empty')
    .max(1000, 'Question must be 1000 characters or fewer'),
  documentIds: z
    .array(z.string().uuid('Each documentId must be a valid UUID'))
    .optional(),
});

export async function askQuestion(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    next(new ValidationError(parsed.error.issues[0].message));
    return;
  }

  const { question, documentIds } = parsed.data;

  try {
    const result = await chatService.askQuestion(req.userId, question, documentIds);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
