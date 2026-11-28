import { Router } from 'express';
import { adminController } from '../controllers/admin.controller';
import { categoryController } from '../controllers/category.controller';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));

router.get('/analytics', (req, res, next) => adminController.getAnalytics(req, res, next));
router.get('/analytics/overview', (req, res, next) => adminController.getAnalytics(req, res, next));
router.get('/analytics/sales', (req, res, next) => adminController.getAnalytics(req, res, next));
router.get('/analytics/orders', (req, res, next) => adminController.getAnalytics(req, res, next));
router.get('/analytics/vendors', (req, res, next) => adminController.getAnalytics(req, res, next));
router.get('/analytics/products', (req, res, next) => adminController.getAnalytics(req, res, next));

// Admin Vendor Governance
router.get('/vendors', (req, res, next) => adminController.getVendors(req, res, next));
router.get('/vendors/:id', (req, res, next) => adminController.getVendorById(req, res, next));
router.put('/vendors/:id/approve', (req, res, next) => adminController.approveVendor(req, res, next));
router.put('/vendors/:id/reject', (req, res, next) => adminController.rejectVendor(req, res, next));
router.put('/vendors/:id/suspend', (req, res, next) => adminController.suspendVendor(req, res, next));
router.put('/vendors/:id/status', (req, res, next) => adminController.updateVendorStatus(req, res, next));

// Admin User Management
router.get('/users', (req, res, next) => adminController.getUsers(req, res, next));
router.put('/users/:id/status', (req, res, next) => adminController.toggleUserActive(req, res, next));

// Admin Category Governance (Section 6)
router.post('/categories', (req, res, next) => categoryController.createCategory(req, res, next));
router.put('/categories/:id', (req, res, next) => categoryController.updateCategory(req, res, next));
router.delete('/categories/:id', (req, res, next) => categoryController.deleteCategory(req, res, next));

// Admin Orders Monitoring (Milestone 5)
router.get('/orders', (req, res, next) => adminController.getAllOrders(req, res, next));

// Admin Payments Monitoring
router.get('/payments', (req, res, next) => adminController.getAllPayments(req, res, next));

// Admin Commissions & Revenue
router.get('/commissions', (req, res, next) => adminController.getCommissions(req, res, next));

// Elasticsearch Reindexing (Milestone 4)
router.post('/search/reindex', (req, res, next) => adminController.reindexProducts(req, res, next));
router.post('/reindex', (req, res, next) => adminController.reindexProducts(req, res, next));

export default router;
