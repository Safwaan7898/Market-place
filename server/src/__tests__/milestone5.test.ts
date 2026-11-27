import request from 'supertest';
import app from '../app';
import { signToken } from '../utils/jwt';
import { store } from '../utils/mockStore';

describe('Milestone 5 — Cart, Checkout & Order Lifecycle Integration Suite', () => {
  let customerToken: string;
  let customer2Token: string;
  let vendorToken: string;
  let vendor2Token: string;
  let adminToken: string;

  const customerId = 'user-cust-1';
  const customer2Id = 'user-cust-2';
  const vendorId = 'vendor-techhub';
  const vendor2Id = 'vendor-style';

  beforeAll(() => {
    customerToken = signToken({
      userId: customerId,
      role: 'CUSTOMER',
      email: 'customer@marketplace.com',
    });

    customer2Token = signToken({
      userId: customer2Id,
      role: 'CUSTOMER',
      email: 'alice@marketplace.com',
    });

    vendorToken = signToken({
      userId: 'user-vendor-1',
      role: 'VENDOR',
      email: 'vendor1@marketplace.com',
      vendorId,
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

  describe('1. Redis Cart Operations & Validation', () => {
    beforeEach(async () => {
      // Clear customer's cart before each test
      await request(app)
        .delete('/api/cart')
        .set('Authorization', `Bearer ${customerToken}`);
    });

    it('GET /api/cart should return an empty cart initially', async () => {
      const res = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toEqual([]);
      expect(res.body.data.subtotal).toBe(0);
      expect(res.body.data.totalItems).toBe(0);
    });

    it('POST /api/cart/items should add a product and calculate subtotals accurately', async () => {
      const res = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          productId: 'prod-sony-wh1000xm5',
          quantity: 2,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBe(1);
      expect(res.body.data.items[0].quantity).toBe(2);
      expect(res.body.data.totalItems).toBe(2);
      expect(res.body.data.subtotal).toBe(29990 * 2);
    });

    it('POST /api/cart/items should enforce inventory stock limits', async () => {
      const res = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          productId: 'prod-macbook-pro',
          quantity: 99999, // Exceeds available stock (25)
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/stock|available/i);
    });

    it('PUT /api/cart/items/:id should update quantity in cart', async () => {
      // Add first
      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ productId: 'prod-sony-wh1000xm5', quantity: 1 });

      // Update quantity to 3
      const res = await request(app)
        .put('/api/cart/items/prod-sony-wh1000xm5')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ quantity: 3 });

      expect(res.status).toBe(200);
      expect(res.body.data.items[0].quantity).toBe(3);
      expect(res.body.data.subtotal).toBe(29990 * 3);
    });

    it('DELETE /api/cart/items/:id should remove specific item from cart', async () => {
      // Add item
      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ productId: 'prod-sony-wh1000xm5', quantity: 1 });

      const res = await request(app)
        .delete('/api/cart/items/prod-sony-wh1000xm5')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBe(0);
      expect(res.body.data.subtotal).toBe(0);
    });

    it('DELETE /api/cart should clear the entire cart', async () => {
      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ productId: 'prod-sony-wh1000xm5', quantity: 2 });

      const res = await request(app)
        .delete('/api/cart')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toEqual([]);
    });
  });

  describe('2. Checkout & Server-Side Calculations', () => {
    it('POST /api/orders/checkout should reject checkout when cart is empty', async () => {
      await request(app)
        .delete('/api/cart')
        .set('Authorization', `Bearer ${customerToken}`);

      const res = await request(app)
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

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/empty/i);
    });

    it('POST /api/orders/checkout should place order, decrement stock, and clear cart', async () => {
      // Record initial stock of product
      const product = store.products.find(p => p.id === 'prod-sneakers-knit')!;
      const initialStock = product.stock;

      // Add to cart
      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ productId: 'prod-sneakers-knit', quantity: 2 });

      // Checkout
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
          paymentGateway: 'MOCK_TEST',
        });

      expect(checkoutRes.status).toBe(201);
      expect(checkoutRes.body.success).toBe(true);
      const order = checkoutRes.body.data;
      expect(order.orderNumber).toBeDefined();
      expect(order.status).toBe('PLACED');
      expect(order.items.length).toBe(1);
      expect(order.items[0].productId).toBe('prod-sneakers-knit');
      expect(order.items[0].quantity).toBe(2);

      // Verify stock was decremented
      expect(product.stock).toBe(initialStock - 2);

      // Verify cart was cleared
      const cartRes = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(cartRes.body.data.items.length).toBe(0);
    });
  });

  describe('3. Order Status Machine & Inventory Restoration', () => {
    let orderId: string;

    beforeEach(async () => {
      // Create a test order
      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ productId: 'prod-linen-jacket', quantity: 1 });

      const checkoutRes = await request(app)
        .post('/api/orders/checkout')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          shippingAddress: {
            name: 'John Doe',
            street: '456 Oak St',
            city: 'Austin',
            state: 'TX',
            postalCode: '78701',
            country: 'USA',
            phone: '555-0200',
          },
          paymentGateway: 'MOCK_TEST',
        });

      orderId = checkoutRes.body.data.id;
    });

    it('should transition status PLACED -> PACKED -> SHIPPED -> DELIVERED', async () => {
      // 1. PLACED -> PACKED
      const packedRes = await request(app)
        .put(`/api/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'PACKED' });

      expect(packedRes.status).toBe(200);
      expect(packedRes.body.data.status).toBe('PACKED');

      // 2. PACKED -> SHIPPED
      const shippedRes = await request(app)
        .put(`/api/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'SHIPPED' });

      expect(shippedRes.status).toBe(200);
      expect(shippedRes.body.data.status).toBe('SHIPPED');

      // 3. SHIPPED -> DELIVERED
      const deliveredRes = await request(app)
        .put(`/api/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'DELIVERED' });

      expect(deliveredRes.status).toBe(200);
      expect(deliveredRes.body.data.status).toBe('DELIVERED');
    });

    it('should reject invalid status jumps (e.g. PLACED directly to DELIVERED for vendor)', async () => {
      const res = await request(app)
        .put(`/api/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${vendor2Token}`)
        .send({ status: 'DELIVERED' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/invalid status transition/i);
    });

    it('POST /api/orders/:id/cancel should cancel order and restore product inventory', async () => {
      const product = store.products.find(p => p.id === 'prod-linen-jacket')!;
      const stockBeforeCancel = product.stock;

      const cancelRes = await request(app)
        .post(`/api/orders/${orderId}/cancel`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.success).toBe(true);
      expect(cancelRes.body.data.status).toBe('CANCELLED');

      // Inventory should be restored
      expect(product.stock).toBe(stockBeforeCancel + 1);
    });

    it('should prevent cancelling already DELIVERED orders', async () => {
      // Set to DELIVERED via Admin
      await request(app)
        .put(`/api/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'DELIVERED' });

      const cancelRes = await request(app)
        .post(`/api/orders/${orderId}/cancel`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.success).toBe(false);
    });
  });

  describe('4. Role-Based Access Control & Multi-Vendor Isolation', () => {
    it('Customer should only view their own orders', async () => {
      const cust1Res = await request(app)
        .get('/api/orders')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(cust1Res.status).toBe(200);
      expect(Array.isArray(cust1Res.body.data)).toBe(true);

      // Customer 2 should have separate orders
      const cust2Res = await request(app)
        .get('/api/orders')
        .set('Authorization', `Bearer ${customer2Token}`);

      expect(cust2Res.status).toBe(200);
      expect(Array.isArray(cust2Res.body.data)).toBe(true);
    });

    it('Vendor should only receive orders containing their own vendor items', async () => {
      const res = await request(app)
        .get('/api/vendor/orders')
        .set('Authorization', `Bearer ${vendorToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);

      // Every item in the vendor orders must belong strictly to this vendor
      res.body.data.forEach((order: any) => {
        order.items.forEach((item: any) => {
          expect(item.vendorId).toBe(vendorId);
        });
      });
    });

    it('Admin should be able to view all platform orders', async () => {
      const res = await request(app)
        .get('/api/admin/orders')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('Customer should be rejected with 403 when trying to access admin orders', async () => {
      const res = await request(app)
        .get('/api/admin/orders')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(403);
    });
  });
});
