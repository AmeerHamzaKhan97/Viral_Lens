import { ValidationError } from '../types/errors';

const MAX_UPLOAD_BYTES = parseInt(process.env.MAX_UPLOAD_MB ?? '20', 10) * 1024 * 1024;

// PDF magic bytes: %PDF
const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46]);

export function validatePdfBuffer(buffer: Buffer, originalFilename: string): void {
  // Size check
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new ValidationError(
      `File exceeds maximum size of ${process.env.MAX_UPLOAD_MB ?? 20} MB`
    );
  }

  // Magic byte check — first 4 bytes must be %PDF
  if (buffer.length < 4 || !buffer.slice(0, 4).equals(PDF_MAGIC)) {
    throw new ValidationError('File does not appear to be a valid PDF');
  }

  // Extension check
  if (!originalFilename.toLowerCase().endsWith('.pdf')) {
    throw new ValidationError('Only PDF files are allowed');
  }
}

export function sanitizeFilename(filename: string): string {
  // Strip path traversal and keep only safe characters
  const base = filename.replace(/\\/g, '/').split('/').pop() ?? 'file';
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
}
