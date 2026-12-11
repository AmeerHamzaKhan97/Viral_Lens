import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { askQuestion } from '../controllers/chat.controller';

const router = Router();

router.use(authMiddleware);

router.post('/ask', askQuestion);

export default router;
