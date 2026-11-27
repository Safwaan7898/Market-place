import { Router } from 'express';
import { categoryController } from '../controllers/category.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/', (req, res, next) => categoryController.getCategories(req, res, next));
router.post('/', requireAuth, requireRole('ADMIN'), (req, res, next) =>
  categoryController.createCategory(req, res, next)
);

export default router;
