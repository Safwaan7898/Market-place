import { Router } from 'express';
import { categoryController } from '../controllers/category.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Public Category Endpoints
router.get('/', (req, res, next) => categoryController.getCategories(req, res, next));
router.get('/:id', (req, res, next) => categoryController.getCategoryById(req, res, next));

// Admin Category Endpoints
router.post('/', requireAuth, requireRole('ADMIN'), (req, res, next) =>
  categoryController.createCategory(req, res, next)
);
router.put('/:id', requireAuth, requireRole('ADMIN'), (req, res, next) =>
  categoryController.updateCategory(req, res, next)
);
router.delete('/:id', requireAuth, requireRole('ADMIN'), (req, res, next) =>
  categoryController.deleteCategory(req, res, next)
);

export default router;
