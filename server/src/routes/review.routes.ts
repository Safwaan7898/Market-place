import { Router } from 'express';
import { reviewController } from '../controllers/review.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/product/:productId', (req, res, next) =>
  reviewController.getProductReviews(req, res, next)
);

router.post('/', requireAuth, requireRole('CUSTOMER'), (req, res, next) =>
  reviewController.createReview(req, res, next)
);

export default router;
