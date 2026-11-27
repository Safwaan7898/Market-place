import { Router } from 'express';
import { orderController } from '../controllers/order.controller';
import { invoiceService } from '../services/invoice.service';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.use(requireAuth);

router.post('/checkout', (req, res, next) => orderController.checkout(req, res, next));
router.get('/', (req, res, next) => orderController.getMyOrders(req, res, next));
router.get('/my', (req, res, next) => orderController.getMyOrders(req, res, next));
router.get('/vendor', requireRole('VENDOR'), (req, res, next) =>
  orderController.getVendorOrders(req, res, next)
);
router.post('/:id/cancel', (req, res, next) => orderController.cancelOrder(req, res, next));
router.get('/:id', (req, res, next) => orderController.getOrderById(req, res, next));
router.get('/:id/invoice', async (req, res, next) => {
  try {
    const pdfBuffer = await invoiceService.generateInvoicePdf(req.params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Invoice-${req.params.id}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});
router.put('/:id/status', requireRole('VENDOR', 'ADMIN'), (req, res, next) =>
  orderController.updateStatus(req, res, next)
);

export default router;
