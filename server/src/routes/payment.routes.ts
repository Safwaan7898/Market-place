import { Router } from 'express';
import { paymentController } from '../controllers/payment.controller';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

router.post('/create-intent', requireAuth, (req, res, next) =>
  paymentController.createIntent(req, res, next)
);

router.post('/create', requireAuth, (req, res, next) =>
  paymentController.createIntent(req, res, next)
);

router.post('/verify', requireAuth, (req, res, next) =>
  paymentController.verify(req, res, next)
);

// Admin-triggered Refund
router.post('/refund', requireAuth, (req, res, next) =>
  paymentController.refund(req, res, next)
);
router.post('/:id/refund', requireAuth, (req, res, next) =>
  paymentController.refund(req, res, next)
);

// Webhook endpoint (unauthenticated, verified via cryptographic HMAC signature)
router.post('/webhook', (req, res, next) =>
  paymentController.webhook(req, res, next)
);

export default router;
