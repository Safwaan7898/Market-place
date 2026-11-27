import { Router } from 'express';
import { adminController } from '../controllers/admin.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));

router.get('/analytics', (req, res, next) => adminController.getAnalytics(req, res, next));
router.get('/vendors', (req, res, next) => adminController.getVendors(req, res, next));
router.put('/vendors/:id/status', (req, res, next) =>
  adminController.updateVendorStatus(req, res, next)
);
router.get('/users', (req, res, next) => adminController.getUsers(req, res, next));
router.put('/users/:id/status', (req, res, next) =>
  adminController.toggleUserActive(req, res, next)
);
router.get('/commissions', (req, res, next) => adminController.getCommissions(req, res, next));

export default router;
