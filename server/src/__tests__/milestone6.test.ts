import request from 'supertest';
import crypto from 'crypto';
import app from '../app';
import { signToken } from '../utils/jwt';
import { store } from '../utils/mockStore';
import { config } from '../config/env';

describe('Milestone 6 — Payment Gateway, Webhooks, Multi-Vendor Split & Commission', () => {
  let customerToken: string;
  let vendor1Token: string;
  let vendor2Token: string;
  let adminToken: string;

  const vendor1Id = 'vendor-techhub';
  const vendor2Id = 'vendor-style';

  beforeAll(() => {
    customerToken = signToken({
      userId: 'user-cust-1',
      role: 'CUSTOMER',
      email: 'customer@marketplace.com',
    });

    vendor1Token = signToken({
      userId: 'user-vendor-1',
      role: 'VENDOR',
      email: 'vendor1@marketplace.com',
      vendorId: vendor1Id,
    });

    vendor2Token = signToken({
      userId: 'user-vendor-2',
      role: 'VENDOR',
      email: 'vendor2@marketplace.com',
      vendorId: vendor2Id,
    });

    adminToken = signToken({
      userId: 'user-admin-1',
      role: 'ADMIN',
      email: 'admin@marketplace.com',
    });
  });

  describe('1. Payment Intent Creation', () => {
    let orderId: string;

    beforeEach(async () => {
      // Create a fresh order for payment tests
      await request(app)
        .delete('/api/cart')
        .set('Authorization', `Bearer ${customerToken}`);

      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ productId: 'prod-sony-wh1000xm5', quantity: 1 });

      const checkoutRes = await request(app)
        .post('/api/orders/checkout')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          shippingAddress: {
            name: 'John Doe',
            street: '123 Main St',
            city: 'Springfield',
            state: 'IL',
            postalCode: '62701',
            country: 'USA',
            phone: '555-0100',
          },
          paymentGateway: 'RAZORPAY',
        });

      orderId = checkoutRes.body.data.id;
    });

    it('POST /api/payments/create-intent should create payment order with correct amount & currency', async () => {
      const res = await request(app)
        .post('/api/payments/create-intent')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ orderId, gateway: 'RAZORPAY' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.orderId).toBeDefined();
      expect(res.body.data.currency).toBe('INR');
      expect(res.body.data.amount).toBeGreaterThan(0);
    });

    it('POST /api/payments/create alias should also work', async () => {
      const res = await request(app)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ orderId, gateway: 'MOCK_TEST' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.amount).toBeDefined();
    });
  });

  describe('2. Payment Verification & HMAC-SHA256 Cryptography', () => {
    let orderId: string;
    const testSecret = config.payment.razorpay.keySecret || 'test_secret';

    beforeEach(async () => {
      await request(app)
        .delete('/api/cart')
        .set('Authorization', `Bearer ${customerToken}`);

      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ productId: 'prod-sneakers-knit', quantity: 1 });

      const checkoutRes = await request(app)
        .post('/api/orders/checkout')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          shippingAddress: {
            name: 'John Doe',
            street: '123 Main St',
            city: 'New York',
            state: 'NY',
            postalCode: '10001',
            country: 'USA',
            phone: '555-0100',
          },
          paymentGateway: 'RAZORPAY',
        });

      orderId = checkoutRes.body.data.id;
    });

    it('should reject invalid payment signature with 400', async () => {
      const res = await request(app)
        .post('/api/payments/verify')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId,
          gatewayOrderId: 'order_test_fake_123',
          gatewayPaymentId: 'pay_test_fake_456',
          signature: 'completely_fraudulent_tampered_signature',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/signature verification failed/i);
    });

    it('should accept valid HMAC-SHA256 signature and update payment & order to PAID/PACKED', async () => {
      const gatewayOrderId = 'order_valid_rzp_999';
      const gatewayPaymentId = 'pay_valid_rzp_888';

      // Generate exact valid cryptographic HMAC-SHA256 signature
      const validSignature = crypto
        .createHmac('sha256', testSecret)
        .update(`${gatewayOrderId}|${gatewayPaymentId}`)
        .digest('hex');

      const res = await request(app)
        .post('/api/payments/verify')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId,
          gatewayOrderId,
          gatewayPaymentId,
          signature: validSignature,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PAID');

      // Verify payment in store is PAID
      const payment = store.payments.find(p => p.orderId === orderId);
      expect(payment?.status).toBe('PAID');
      expect(payment?.gatewayPaymentId).toBe(gatewayPaymentId);

      // Verify order transitioned to PACKED
      const order = store.orders.find(o => o.id === orderId);
      expect(order?.status).toBe('PACKED');
    });
  });

  describe('3. Multi-Vendor Split Payments & Commission Calculations', () => {
    let multiVendorOrderId: string;

    beforeAll(async () => {
      await request(app)
        .delete('/api/cart')
        .set('Authorization', `Bearer ${customerToken}`);

      // Add item from Vendor 1 (TechHub, commissionRate 10%)
      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ productId: 'prod-sony-wh1000xm5', quantity: 1 }); // 29990

      // Add item from Vendor 2 (Urban Threads, commissionRate 12%)
      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ productId: 'prod-linen-jacket', quantity: 1 }); // 12499

      const checkoutRes = await request(app)
        .post('/api/orders/checkout')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          shippingAddress: {
            name: 'John Doe',
            street: '123 Main St',
            city: 'Springfield',
            state: 'IL',
            postalCode: '62701',
            country: 'USA',
            phone: '555-0100',
          },
          paymentGateway: 'MOCK_TEST',
        });

      multiVendorOrderId = checkoutRes.body.data.id;
    });

    it('should split order into separate vendor commissions with correct deduction percentages', () => {
      const commissions = store.commissions.filter(c => c.orderId === multiVendorOrderId);
      expect(commissions.length).toBe(2);

      const commV1 = commissions.find(c => c.vendorId === vendor1Id)!;
      expect(commV1).toBeDefined();
      expect(commV1.saleAmount).toBe(29990);
      expect(commV1.commissionRate).toBe(10);
      expect(commV1.commissionAmount).toBe(2999);
      expect(commV1.vendorPayout).toBe(29990 - 2999);

      const commV2 = commissions.find(c => c.vendorId === vendor2Id)!;
      expect(commV2).toBeDefined();
      expect(commV2.saleAmount).toBe(12499);
      expect(commV2.commissionRate).toBe(12);
      expect(commV2.commissionAmount).toBe(Number(((12499 * 12) / 100).toFixed(2)));
      expect(commV2.vendorPayout).toBe(Number((12499 - commV2.commissionAmount).toFixed(2)));
    });

    it('GET /api/vendor/earnings should return only vendor1 earnings without leakage', async () => {
      const res = await request(app)
        .get('/api/vendor/earnings')
        .set('Authorization', `Bearer ${vendor1Token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.vendorId).toBe(vendor1Id);
      expect(res.body.data.grossSales).toBeGreaterThan(0);
      expect(res.body.data.totalCommission).toBeGreaterThan(0);
      expect(res.body.data.netEarnings).toBeGreaterThan(0);

      // Verify no records from vendor2 leak in
      res.body.data.records.forEach((rec: any) => {
        expect(rec.vendorId).toBe(vendor1Id);
      });
    });

    it('GET /api/admin/commissions should aggregate platform-wide revenue and commissions', async () => {
      const res = await request(app)
        .get('/api/admin/commissions')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalMarketplaceRevenue).toBeGreaterThan(0);
      expect(res.body.data.totalCommissionEarned).toBeGreaterThan(0);
      expect(res.body.data.totalVendorPayouts).toBeGreaterThan(0);
    });
  });

  describe('4. Idempotent Webhook Handling & Replay Attack Protection', () => {
    const webhookSecret = config.payment.razorpay.webhookSecret || 'test_webhook_secret';

    it('should process a valid webhook event and confirm payment', async () => {
      const order = store.orders[0];
      const payload = {
        event: 'order.paid',
        id: `evt_${Date.now()}`,
        payload: {
          payment: {
            entity: {
              id: `pay_wh_${Date.now()}`,
              notes: { orderId: order.id },
            },
          },
        },
      };

      const rawBody = JSON.stringify(payload);
      const signature = crypto
        .createHmac('sha256', webhookSecret)
        .update(rawBody)
        .digest('hex');

      const res = await request(app)
        .post('/api/payments/webhook')
        .set('x-razorpay-signature', signature)
        .send(payload);

      expect(res.status).toBe(200);
      expect(res.body.received).toBe(true);
    });

    it('should reject forged webhook signature with 400', async () => {
      const payload = { event: 'payment.captured' };
      const res = await request(app)
        .post('/api/payments/webhook')
        .set('x-razorpay-signature', 'forged_fake_signature')
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should handle duplicate webhook events idempotently without double processing', async () => {
      const fixedEventId = `evt_idempotent_${Date.now()}`;
      const payload = {
        event: 'payment.captured',
        id: fixedEventId,
        payload: {
          payment: {
            entity: {
              id: 'pay_idem_123',
              notes: { orderId: store.orders[0].id },
            },
          },
        },
      };

      const rawBody = JSON.stringify(payload);
      const signature = crypto
        .createHmac('sha256', webhookSecret)
        .update(rawBody)
        .digest('hex');

      // First delivery
      const res1 = await request(app)
        .post('/api/payments/webhook')
        .set('x-razorpay-signature', signature)
        .send(payload);
      expect(res1.status).toBe(200);

      // Replayed delivery (same event id)
      const res2 = await request(app)
        .post('/api/payments/webhook')
        .set('x-razorpay-signature', signature)
        .send(payload);
      expect(res2.status).toBe(200);
      expect(res2.body.message).toMatch(/idempotent/i);
    });
  });

  describe('5. Payment Refunds', () => {
    it('POST /api/payments/refund should mark payment & order as REFUNDED', async () => {
      // Grab a test order that was paid
      const order = store.orders[0];
      const res = await request(app)
        .post('/api/payments/refund')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order.id,
          reason: 'Customer requested cancellation before shipment',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.payment.status).toBe('REFUNDED');

      // Commissions should be CANCELLED
      const commissions = store.commissions.filter(c => c.orderId === order.id);
      commissions.forEach(c => {
        expect(c.status).toBe('CANCELLED');
      });
    });
  });
});
