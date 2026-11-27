import request from 'supertest';
import app from '../app';
import { signToken } from '../utils/jwt';
import { store } from '../utils/mockStore';

describe('Milestone 7 — Reviews, Coupons, PDF Invoices & Analytics', () => {
  let customer1Token: string;
  let customer2Token: string;
  let adminToken: string;
  let vendorToken: string;

  const customer1Id = 'user-cust-1';
  const customer2Id = 'user-cust-2';
  const deliveredProductId = 'prod-macbook-pro'; // In demoOrder for customer1

  beforeAll(() => {
    customer1Token = signToken({
      userId: customer1Id,
      role: 'CUSTOMER',
      email: 'customer@marketplace.com',
    });

    customer2Token = signToken({
      userId: customer2Id,
      role: 'CUSTOMER',
      email: 'alice@marketplace.com',
    });

    adminToken = signToken({
      userId: 'user-admin-1',
      role: 'ADMIN',
      email: 'admin@marketplace.com',
    });

    vendorToken = signToken({
      userId: 'user-vendor-1',
      role: 'VENDOR',
      email: 'vendor1@marketplace.com',
      vendorId: 'vendor-techhub',
    });
  });

  describe('1. Verified Purchase Reviews & Moderation', () => {
    it('should reject reviews from customers who have NOT purchased the product (Rule 22 Verified Purchase)', async () => {
      // Customer 2 has no orders for prod-macbook-pro
      const res = await request(app)
        .post(`/api/products/${deliveredProductId}/reviews`)
        .set('Authorization', `Bearer ${customer2Token}`)
        .send({
          rating: 5,
          comment: 'I do not own this laptop but it looks amazing in photos!',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/verified purchase/i);
    });

    it('should reject ratings outside the 1 to 5 star range', async () => {
      const res = await request(app)
        .post(`/api/products/${deliveredProductId}/reviews`)
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          rating: 10,
          comment: 'Over the top rating!',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should allow verified buyers to submit a product review and update product rating', async () => {
      // Clean previous review if any for fresh test
      store.reviews = store.reviews.filter(
        r => !(r.customerId === customer1Id && r.productId === deliveredProductId)
      );

      const res = await request(app)
        .post(`/api/products/${deliveredProductId}/reviews`)
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          rating: 5,
          comment: 'Incredible performance, ultra quiet and outstanding battery life!',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.rating).toBe(5);
      expect(res.body.data.comment).toContain('Incredible performance');

      // Verify product rating was recalculated
      const prod = store.products.find(p => p.id === deliveredProductId);
      expect(prod?.reviewCount).toBeGreaterThan(0);
      expect(prod?.rating).toBeGreaterThan(0);
    });

    it('should reject duplicate reviews from the same customer for the same product', async () => {
      const res = await request(app)
        .post(`/api/products/${deliveredProductId}/reviews`)
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          rating: 4,
          comment: 'Trying to review a second time...',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/already submitted/i);
    });

    it('GET /api/products/:id/reviews should retrieve all public reviews for product', async () => {
      const res = await request(app).get(`/api/products/${deliveredProductId}/reviews`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('DELETE /api/reviews/:id should allow admin or review author to moderate/delete review', async () => {
      const userReview = store.reviews.find(
        r => r.customerId === customer1Id && r.productId === deliveredProductId
      );
      expect(userReview).toBeDefined();

      const res = await request(app)
        .delete(`/api/reviews/${userReview?.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify review was removed from store
      const exists = store.reviews.some(r => r.id === userReview?.id);
      expect(exists).toBe(false);
    });
  });

  describe('2. Coupon System & Discount Calculation', () => {
    it('POST /api/coupons/validate should validate percentage coupon with minimum order check', async () => {
      const res = await request(app)
        .post('/api/coupons/validate')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          code: 'WELCOME10',
          orderAmount: 10000,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isValid).toBe(true);
      expect(res.body.data.discountType).toBe('PERCENTAGE');
      expect(res.body.data.discountAmount).toBe(1000); // 10% of 10,000
      expect(res.body.data.finalAmount).toBe(9000);
    });

    it('POST /api/coupons/validate should reject order amount below coupon minimum', async () => {
      const res = await request(app)
        .post('/api/coupons/validate')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          code: 'SAVE500', // min order 2500
          orderAmount: 1500,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/at least/i);
    });

    it('POST /api/coupons/validate should reject non-existent or invalid coupons', async () => {
      const res = await request(app)
        .post('/api/coupons/validate')
        .set('Authorization', `Bearer ${customer1Token}`)
        .send({
          code: 'NON_EXISTENT_CODE_XYZ',
          orderAmount: 5000,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('Admin should be able to create and delete a new promotional coupon', async () => {
      const newCouponCode = `PROMO${Date.now()}`;
      const createRes = await request(app)
        .post('/api/coupons')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: newCouponCode,
          discountType: 'FIXED',
          discountValue: 250,
          minimumOrderAmount: 1000,
          expiryDate: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.success).toBe(true);
      expect(createRes.body.data.code).toBe(newCouponCode);

      // Delete the created coupon
      const deleteRes = await request(app)
        .delete(`/api/coupons/${newCouponCode}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);
    });
  });

  describe('3. PDF Invoice Generation & Streaming', () => {
    it('GET /api/orders/:id/invoice should stream a valid PDF invoice document', async () => {
      const order = store.orders[0];
      const res = await request(app)
        .get(`/api/orders/${order.id}/invoice`)
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['content-disposition']).toContain(`Invoice-${order.id}.pdf`);

      // Verify PDF Magic Bytes (%PDF-)
      const pdfHeader = res.body.slice(0, 5).toString('ascii');
      expect(pdfHeader).toBe('%PDF-');
    });

    it('GET /api/orders/:id/invoice should return 404 for invalid order', async () => {
      const res = await request(app)
        .get('/api/orders/non-existent-order-id/invoice')
        .set('Authorization', `Bearer ${customer1Token}`);

      expect(res.status).toBe(404);
    });
  });

  describe('4. Real-Time Admin Analytics & Reporting', () => {
    it('GET /api/admin/analytics should aggregate customers, vendors, orders, and commissions', async () => {
      const res = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const stats = res.body.data.stats;
      expect(stats.totalCustomers).toBeGreaterThan(0);
      expect(stats.totalVendors).toBeGreaterThan(0);
      expect(stats.totalProducts).toBeGreaterThan(0);
      expect(stats.totalOrders).toBeGreaterThan(0);
      expect(stats.totalRevenue).toBeGreaterThan(0);
      expect(stats.totalCommission).toBeGreaterThan(0);
      expect(stats.totalVendorPayouts).toBeGreaterThan(0);
    });

    it('GET /api/admin/analytics/overview sub-route should also return platform stats', async () => {
      const res = await request(app)
        .get('/api/admin/analytics/overview')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.stats.totalRevenue).toBeDefined();
    });
  });
});
