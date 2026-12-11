import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import {
  requestUploadUrl,
  listDocuments,
  getDocument,
  processDocument,
  deleteDocument,
  replaceDocument,
  processNewVersion,
} from '../controllers/documents.controller';

const router = Router();

router.use(authMiddleware);

router.post('/upload-url', requestUploadUrl);
router.get('/', listDocuments);
router.get('/:id', getDocument);
router.post('/:id/process', processDocument);
router.delete('/:id', deleteDocument);
router.post('/:id/replace', replaceDocument);
router.post('/:id/versions/:versionId/process', processNewVersion);

export default router;
