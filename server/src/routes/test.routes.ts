import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { AuthenticatedRequest } from '../types';

const router = Router();

// Test endpoint for CUSTOMER role
router.get('/customer', requireAuth, requireRole('CUSTOMER'), (req: AuthenticatedRequest, res) => {
  res.json({
    success: true,
    message: 'Welcome to Customer protected route',
    user: {
      userId: req.user?.userId,
      email: req.user?.email,
      role: req.user?.role,
    },
  });
});

// Test endpoint for VENDOR role
router.get('/vendor', requireAuth, requireRole('VENDOR'), (req: AuthenticatedRequest, res) => {
  res.json({
    success: true,
    message: 'Welcome to Vendor protected route',
    user: {
      userId: req.user?.userId,
      email: req.user?.email,
      role: req.user?.role,
      vendorId: req.user?.vendorId,
    },
  });
});

// Test endpoint for ADMIN role
router.get('/admin', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
  res.json({
    success: true,
    message: 'Welcome to Admin protected route',
    user: {
      userId: req.user?.userId,
      email: req.user?.email,
      role: req.user?.role,
    },
  });
});

export default router;
