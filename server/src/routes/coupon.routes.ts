import { Router } from 'express';
import { couponController } from '../controllers/coupon.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.post('/validate', requireAuth, (req, res, next) => couponController.validate(req, res, next));
router.get('/', (req, res, next) => couponController.getAll(req, res, next));
router.post('/', requireAuth, requireRole('ADMIN'), (req, res, next) =>
  couponController.create(req, res, next)
);

router.delete('/:id', requireAuth, requireRole('ADMIN'), (req, res, next) =>
  couponController.delete(req, res, next)
);

export default router;
