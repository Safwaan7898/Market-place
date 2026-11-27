import { Router } from 'express';
import multer from 'multer';
import { productController } from '../controllers/product.controller';
import { reviewController } from '../controllers/review.controller';
import { requireAuth, requireApprovedVendor, requireRole } from '../middleware/auth.middleware';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype.toLowerCase())) {
      cb(new Error('Only JPEG, PNG, and WebP images are allowed'));
      return;
    }
    cb(null, true);
  },
});

// Public browse & search
router.get('/', (req, res, next) => productController.getProducts(req, res, next));
router.get('/search', (req, res, next) => productController.getProducts(req, res, next));
router.get('/:id', (req, res, next) => productController.getProductById(req, res, next));

// Product Reviews
router.get('/:id/reviews', (req, res, next) => reviewController.getProductReviews(req, res, next));
router.post(
  '/:id/reviews',
  requireAuth,
  requireRole('CUSTOMER'),
  (req, res, next) => {
    req.body.productId = req.params.id;
    reviewController.createReview(req, res, next);
  }
);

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

// Product Images Management (Section 15)
router.post(
  '/:id/images',
  requireAuth,
  requireRole('VENDOR', 'ADMIN'),
  upload.array('images', 5),
  (req, res, next) => productController.addProductImages(req, res, next)
);

router.delete(
  '/:id/images/:imageId',
  requireAuth,
  requireRole('VENDOR', 'ADMIN'),
  (req, res, next) => productController.deleteProductImage(req, res, next)
);

router.put(
  '/:id/images/:imageId/primary',
  requireAuth,
  requireRole('VENDOR', 'ADMIN'),
  (req, res, next) => productController.setPrimaryImage(req, res, next)
);

export default router;
