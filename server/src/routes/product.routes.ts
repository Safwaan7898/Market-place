import { Router } from 'express';
import { productController } from '../controllers/product.controller';
import { requireAuth, requireApprovedVendor, requireRole } from '../middleware/auth.middleware';

const router = Router();

// Public browse & search
router.get('/', (req, res, next) => productController.getProducts(req, res, next));
router.get('/search', (req, res, next) => productController.getProducts(req, res, next));
router.get('/:id', (req, res, next) => productController.getProductById(req, res, next));

// Vendor actions (requires approved vendor status)
router.post(
  '/',
  requireAuth,
  requireRole('VENDOR'),
  requireApprovedVendor,
  (req, res, next) => productController.createProduct(req, res, next)
);

router.put(
  '/:id',
  requireAuth,
  requireRole('VENDOR', 'ADMIN'),
  (req, res, next) => productController.updateProduct(req, res, next)
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('VENDOR', 'ADMIN'),
  (req, res, next) => productController.deleteProduct(req, res, next)
);

export default router;
