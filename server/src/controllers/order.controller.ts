import { Response, NextFunction } from 'express';
import { orderService } from '../services/order.service';
import { checkoutSchema, updateOrderStatusSchema } from '../validators/order.validator';
import { AuthenticatedRequest, OrderStatus } from '../types';

export class OrderController {
  async checkout(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const validated = checkoutSchema.parse(req.body);
      const order = await orderService.checkout(userId, validated);

      res.status(201).json({
        success: true,
        message: 'Order created successfully',
        data: order,
      });
    } catch (err) {
      next(err);
    }
  }

  async getMyOrders(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const orders = await orderService.getCustomerOrders(userId);
      res.json({
        success: true,
        data: orders,
      });
    } catch (err) {
      next(err);
    }
  }

  async getVendorOrders(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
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
  }

  async getOrderById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId || '';
      const role = req.user?.role || 'CUSTOMER';
      const vendorId = req.user?.vendorId;

      const order = await orderService.getOrderById(req.params.id, userId, role, vendorId);
      res.json({
        success: true,
        data: order,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateStatus(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = updateOrderStatusSchema.parse(req.body);
      const role = req.user?.role || 'CUSTOMER';
      const vendorId = req.user?.vendorId;

      const updated = await orderService.updateOrderStatus(
        req.params.id,
        validated.status as OrderStatus,
        role,
        vendorId
      );

      res.json({
        success: true,
        message: `Order status updated to ${validated.status}`,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async cancelOrder(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId || '';
      const role = req.user?.role || 'CUSTOMER';

      const cancelled = await orderService.cancelOrder(req.params.id, userId, role);
      res.json({
        success: true,
        message: 'Order cancelled successfully and inventory restored',
        data: cancelled,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const orderController = new OrderController();
