import { Request, Response, NextFunction } from 'express';
import { paymentService } from '../services/payment.service';
import { AuthenticatedRequest } from '../types';

export class PaymentController {
  async createIntent(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { orderId, gateway } = req.body;
      if (!orderId) {
        res.status(400).json({ success: false, message: 'Order ID is required' });
        return;
      }

      const intent = await paymentService.createPaymentIntent(orderId, gateway);
      res.json({
        success: true,
        data: intent,
      });
    } catch (err) {
      next(err);
    }
  }

  async verify(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { orderId, gatewayOrderId, gatewayPaymentId, signature } = req.body;
      if (!orderId || !gatewayPaymentId) {
        res.status(400).json({ success: false, message: 'Missing payment verification details' });
        return;
      }

      const result = await paymentService.verifyPayment({
        orderId,
        gatewayOrderId,
        gatewayPaymentId,
        signature,
      });

      res.json({
        success: true,
        message: result.message,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async webhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const signature = (req.headers['x-razorpay-signature'] ||
        req.headers['stripe-signature'] ||
        '') as string;
      const gateway = req.headers['stripe-signature'] ? 'STRIPE' : 'RAZORPAY';

      const result = await paymentService.handleWebhook(
        typeof req.body === 'string' ? req.body : JSON.stringify(req.body),
        signature,
        gateway
      );

      res.json(result);
    } catch (err) {
      next(err);
    }
  }

  async refund(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const targetId = req.params.id || req.body.orderId || req.body.paymentId;
      const { reason } = req.body;
      if (!targetId) {
        res.status(400).json({ success: false, message: 'Payment ID or Order ID is required' });
        return;
      }

      const result = await paymentService.refundPayment(targetId, reason);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}

export const paymentController = new PaymentController();
