import crypto from 'crypto';
import Razorpay from 'razorpay';
import Stripe from 'stripe';
import { config } from '../config/env';
import { prisma, isDatabaseConnected } from '../config/db';
import { store } from '../utils/mockStore';
import { AppError } from '../middleware/error.middleware';

export class PaymentService {
  private razorpayClient: Razorpay | null = null;
  private stripeClient: Stripe | null = null;

  constructor() {
    if (config.payment.razorpay.keyId !== 'rzp_test_placeholder_key_id') {
      try {
        this.razorpayClient = new Razorpay({
          key_id: config.payment.razorpay.keyId,
          key_secret: config.payment.razorpay.keySecret,
        });
      } catch (err) {
        console.warn('Razorpay initialization warning:', err);
      }
    }

    if (config.payment.stripe.secretKey !== 'sk_test_placeholder_key') {
      try {
        this.stripeClient = new Stripe(config.payment.stripe.secretKey, {
          apiVersion: '2025-01-27.acacia' as any,
        });
      } catch (err) {
        console.warn('Stripe initialization warning:', err);
      }
    }
  }

  async createPaymentIntent(orderId: string, gateway: 'RAZORPAY' | 'STRIPE' | 'MOCK_TEST') {
    let order: any = null;
    if (isDatabaseConnected()) {
      order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { payment: true },
      });
    } else {
      order = store.orders.find(o => o.id === orderId);
    }

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    const amountInPaiseOrCents = Math.round(order.total * 100);

    // 1. Razorpay integration
    if (gateway === 'RAZORPAY' && this.razorpayClient) {
      try {
        const rzpOrder = await this.razorpayClient.orders.create({
          amount: amountInPaiseOrCents,
          currency: 'INR',
          receipt: order.orderNumber,
          notes: { orderId: order.id },
        });

        await this.updatePaymentRecord(order.id, {
          gateway: 'RAZORPAY',
          gatewayOrderId: rzpOrder.id,
        });

        return {
          gateway: 'RAZORPAY',
          key: config.payment.razorpay.keyId,
          orderId: rzpOrder.id,
          amount: amountInPaiseOrCents,
          currency: 'INR',
        };
      } catch (err: any) {
        console.warn('Razorpay error, falling back to sandbox test gateway:', err.message);
      }
    }

    // 2. Stripe integration
    if (gateway === 'STRIPE' && this.stripeClient) {
      try {
        const intent = await this.stripeClient.paymentIntents.create({
          amount: amountInPaiseOrCents,
          currency: 'inr',
          metadata: { orderId: order.id, orderNumber: order.orderNumber },
        });

        await this.updatePaymentRecord(order.id, {
          gateway: 'STRIPE',
          gatewayOrderId: intent.id,
        });

        return {
          gateway: 'STRIPE',
          clientSecret: intent.client_secret,
          publishableKey: config.payment.stripe.publishableKey,
          amount: amountInPaiseOrCents,
        };
      } catch (err: any) {
        console.warn('Stripe error, falling back to sandbox test gateway:', err.message);
      }
    }

    // 3. Sandbox / Test Gateway Fallback (Guarantees reliable 100% test flow)
    const mockGatewayOrderId = `mock_order_${Date.now()}`;
    await this.updatePaymentRecord(order.id, {
      gateway: gateway || 'MOCK_TEST',
      gatewayOrderId: mockGatewayOrderId,
    });

    return {
      gateway: gateway || 'MOCK_TEST',
      orderId: mockGatewayOrderId,
      amount: order.total,
      currency: 'INR',
      isSandboxTest: true,
      instructions: 'Click Pay Now to complete test payment verification.',
    };
  }

  async verifyPayment(data: {
    orderId: string;
    gatewayOrderId?: string;
    gatewayPaymentId: string;
    signature?: string;
  }) {
    const { orderId, gatewayOrderId, gatewayPaymentId, signature } = data;

    // Verify signature if Razorpay keys are live
    if (this.razorpayClient && gatewayOrderId && signature) {
      const generatedSignature = crypto
        .createHmac('sha256', config.payment.razorpay.keySecret)
        .update(`${gatewayOrderId}|${gatewayPaymentId}`)
        .digest('hex');

      if (generatedSignature !== signature) {
        throw new AppError('Payment signature verification failed', 400);
      }
    }

    // Mark Payment as PAID
    await this.confirmPaymentSuccess(orderId, gatewayPaymentId);

    return {
      success: true,
      message: 'Payment verified and confirmed successfully',
      status: 'PAID',
    };
  }

  async handleWebhook(rawBody: string, signature: string, gateway: string) {
    if (gateway === 'RAZORPAY') {
      const expected = crypto
        .createHmac('sha256', config.payment.razorpay.webhookSecret)
        .update(rawBody)
        .digest('hex');

      if (expected !== signature) {
        throw new AppError('Invalid webhook signature', 400);
      }

      const event = JSON.parse(rawBody);
      if (event.event === 'order.paid' || event.event === 'payment.captured') {
        const orderId = event.payload.payment.entity.notes?.orderId;
        const paymentId = event.payload.payment.entity.id;
        if (orderId) {
          await this.confirmPaymentSuccess(orderId, paymentId);
        }
      }
      return { received: true };
    }

    if (gateway === 'STRIPE' && this.stripeClient) {
      const event = this.stripeClient.webhooks.constructEvent(
        rawBody,
        signature,
        config.payment.stripe.webhookSecret
      );

      if (event.type === 'payment_intent.succeeded') {
        const intent = event.data.object as Stripe.PaymentIntent;
        const orderId = intent.metadata?.orderId;
        if (orderId) {
          await this.confirmPaymentSuccess(orderId, intent.id);
        }
      }
      return { received: true };
    }

    return { received: true };
  }

  private async updatePaymentRecord(orderId: string, data: any) {
    if (isDatabaseConnected()) {
      await prisma.payment.updateMany({
        where: { orderId },
        data,
      });
      return;
    }

    const payment = store.payments.find(p => p.orderId === orderId);
    if (payment) {
      Object.assign(payment, data);
    }
  }

  private async confirmPaymentSuccess(orderId: string, gatewayPaymentId: string) {
    if (isDatabaseConnected()) {
      await prisma.$transaction([
        prisma.payment.updateMany({
          where: { orderId },
          data: {
            status: 'PAID',
            gatewayPaymentId,
          },
        }),
        prisma.order.update({
          where: { id: orderId },
          data: { status: 'PACKED' },
        }),
        prisma.commission.updateMany({
          where: { orderId },
          data: { status: 'PAID' },
        }),
      ]);
      return;
    }

    const payment = store.payments.find(p => p.orderId === orderId);
    if (payment) {
      payment.status = 'PAID';
      payment.gatewayPaymentId = gatewayPaymentId;
    }

    const order = store.orders.find(o => o.id === orderId);
    if (order) {
      order.status = 'PACKED';
      order.items.forEach(i => (i.status = 'PACKED'));
      order.updatedAt = new Date();
    }

    const commissions = store.commissions.filter(c => c.orderId === orderId);
    commissions.forEach(c => (c.status = 'PAID'));
  }
}

export const paymentService = new PaymentService();
