import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as documentService from '../services/document.service';
import { NotFoundError, ValidationError } from '../types/errors';

const uploadUrlSchema = z.object({
  filename: z
    .string()
    .min(1, 'Filename is required')
    .refine((f) => f.toLowerCase().endsWith('.pdf'), {
      message: 'Only PDF files are allowed',
    }),
});

const replaceSchema = z.object({
  filename: z
    .string()
    .min(1, 'Filename is required')
    .refine((f) => f.toLowerCase().endsWith('.pdf'), {
      message: 'Only PDF files are allowed',
    }),
});

export async function requestUploadUrl(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const parsed = uploadUrlSchema.safeParse(req.body);
  if (!parsed.success) {
    next(new ValidationError(parsed.error.issues[0].message));
    return;
  }
  try {
    const result = await documentService.initiateUpload(req.userId, parsed.data.filename);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function listDocuments(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const documents = await documentService.listDocuments(req.userId);
    res.json({ documents });
  } catch (err) {
    next(err);
  }
}

export async function getDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { id } = req.params;
  try {
    const document = await documentService.getDocument(id, req.userId);
    if (!document) {
      next(new NotFoundError('Document not found'));
      return;
    }
    res.json({ document });
  } catch (err) {
    next(err);
  }
}

export async function processDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { id } = req.params;
  try {
    await documentService.processDocument(id, req.userId);
    res.json({ message: 'Document processed successfully' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'Document not found or access denied') {
      next(new NotFoundError('Document not found'));
      return;
    }
    next(err);
  }
}

export async function deleteDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { id } = req.params;
  try {
    await documentService.deleteDocument(id, req.userId);
    res.json({ message: 'Document deleted successfully' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'NOT_FOUND') {
      next(new NotFoundError('Document not found'));
      return;
    }
    next(err);
  }
}

export async function replaceDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { id } = req.params;
  const parsed = replaceSchema.safeParse(req.body);
  if (!parsed.success) {
    next(new ValidationError(parsed.error.issues[0].message));
    return;
  }
  try {
    const result = await documentService.replaceDocument(id, req.userId, parsed.data.filename);
    res.status(201).json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'NOT_FOUND') {
      next(new NotFoundError('Document not found'));
      return;
    }
    next(err);
  }
}

export async function processNewVersion(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { id, versionId } = req.params;
  try {
    await documentService.processNewVersion(id, versionId, req.userId);
    res.json({ message: 'New version processed successfully' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'NOT_FOUND') {
      next(new NotFoundError('Document or version not found'));
      return;
    }
    next(err);
  }
}
