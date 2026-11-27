import { Router, Response, NextFunction } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { vendorController } from '../controllers/vendor.controller';
import { commissionService } from '../services/commission.service';
import { productService } from '../services/product.service';
import { orderService } from '../services/order.service';
import { AuthenticatedRequest } from '../types';

const router = Router();

router.use(requireAuth, requireRole('VENDOR'));

// Vendor Onboarding & Profile Management
router.post('/onboarding', (req: AuthenticatedRequest, res: Response, next: NextFunction) =>
  vendorController.onboard(req, res, next)
);
router.get('/profile', (req: AuthenticatedRequest, res: Response, next: NextFunction) =>
  vendorController.getProfile(req, res, next)
);
router.put('/profile', (req: AuthenticatedRequest, res: Response, next: NextFunction) =>
  vendorController.updateProfile(req, res, next)
);

// Vendor Earnings & Commissions
router.get('/earnings', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const vendorId = req.user?.vendorId;
    if (!vendorId) {
      res.status(403).json({ success: false, message: 'Vendor profile not found' });
      return;
    }

    const earnings = await commissionService.getVendorEarnings(vendorId);
    res.json({
      success: true,
      data: earnings,
    });
  } catch (err) {
    next(err);
  }
});

// Vendor Products
router.get('/products', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const vendorId = req.user?.vendorId;
    if (!vendorId) {
      res.status(403).json({ success: false, message: 'Vendor profile not found' });
      return;
    }

    const result = await productService.getProducts({
      vendorId,
      page: 1,
      limit: 100,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

// Vendor Orders
router.get('/orders', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const vendorId = req.user?.vendorId;
    if (!vendorId) {
      res.status(403).json({ success: false, message: 'Vendor profile not found' });
      return;
    }

    const orders = await orderService.getVendorOrders(vendorId);
    res.json({
      success: true,
      data: orders,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
