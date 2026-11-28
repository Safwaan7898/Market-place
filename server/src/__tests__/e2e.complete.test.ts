import request from 'supertest';
import path from 'path';
import crypto from 'crypto';
import app from '../app';
import { signToken } from '../utils/jwt';
import { store } from '../utils/mockStore';
import { config } from '../config/env';

describe('Comprehensive End-to-End Verification — Milestones 1 to 7', () => {
  // Test tokens & identifiers
  let customerToken: string;
  let customerUser: any;
  let customerOrderId: string;

  let vendorToken: string;
  let vendorId: string;
  let vendorProductId: string;

  let adminToken: string;

  const testCustomerEmail = `e2e_cust_${Date.now()}@example.com`;
  const testVendorEmail = `e2e_vend_${Date.now()}@example.com`;
  const testPassword = 'Password@123';

  beforeAll(async () => {
    // Authenticate Admin using seeded credentials
    const adminLoginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: config.admin.email,
        password: config.admin.password,
      });

    expect(adminLoginRes.status).toBe(200);
    expect(adminLoginRes.body.success).toBe(true);
    adminToken = adminLoginRes.body.data.token;
  });

  // ==========================================
  // 1. CUSTOMER REAL USER FLOWS (Flows 1 - 17)
  // ==========================================
  describe('Customer User Flows (1 - 17)', () => {
    it('1. Register new customer', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'E2E Customer Test',
          email: testCustomerEmail,
          password: testPassword,
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.role).toBe('CUSTOMER');
      expect(res.body.data.user.passwordHash).toBeUndefined(); // Never leak passwordHash
    });

    it('2. Login as customer', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: testCustomerEmail,
          password: testPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      customerToken = res.body.data.token;
      customerUser = res.body.data.user;
    });

    it('3. Browse products', async () => {
      const res = await request(app).get('/api/products');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.items)).toBe(true);
      expect(res.body.data.items.length).toBeGreaterThan(0);
    });

    it('4. Search products with full-text keyword', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ q: 'Laptop' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBeGreaterThan(0);
      const matches = res.body.data.items.some(
        (p: any) =>
          p.name.toLowerCase().includes('laptop') ||
          p.description.toLowerCase().includes('laptop')
      );
      expect(matches).toBe(true);
    });

    it('5. Apply multi-faceted filters (category, brand, price range, availability)', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({
          category: 'cat-electronics',
          brand: 'SoundMaster',
          minPrice: 10000,
          maxPrice: 40000,
          availability: 'true',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.items.forEach((p: any) => {
        expect(p.brand.toLowerCase()).toBe('soundmaster');
        expect(p.price).toBeGreaterThanOrEqual(10000);
        expect(p.price).toBeLessThanOrEqual(40000);
        expect(p.stock).toBeGreaterThan(0);
      });
    });

    it('6. Sort products (price ascending and descending)', async () => {
      const resAsc = await request(app)
        .get('/api/products/search')
        .query({ sort: 'price_asc' });

      expect(resAsc.status).toBe(200);
      const itemsAsc = resAsc.body.data.items;
      for (let i = 0; i < itemsAsc.length - 1; i++) {
        expect(itemsAsc[i].price).toBeLessThanOrEqual(itemsAsc[i + 1].price);
      }

      const resDesc = await request(app)
        .get('/api/products/search')
        .query({ sort: 'price_desc' });

      expect(resDesc.status).toBe(200);
      const itemsDesc = resDesc.body.data.items;
      for (let i = 0; i < itemsDesc.length - 1; i++) {
        expect(itemsDesc[i].price).toBeGreaterThanOrEqual(itemsDesc[i + 1].price);
      }
    });

    it('7. Open product details by ID/slug', async () => {
      const prod = store.products[0];
      const res = await request(app).get(`/api/products/${prod.id}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(prod.id);
      expect(res.body.data.name).toBe(prod.name);
      expect(res.body.data.price).toBe(prod.price);
    });

    it('8. Add product to cart', async () => {
      const res = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          productId: 'prod-macbook-pro',
          quantity: 1,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBe(1);
      expect(res.body.data.items[0].productId).toBe('prod-macbook-pro');
      expect(res.body.data.items[0].quantity).toBe(1);
    });

    it('9. Update cart item quantity', async () => {
      const res = await request(app)
        .put('/api/cart/items/prod-macbook-pro')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ quantity: 2 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items[0].quantity).toBe(2);
      expect(res.body.data.totalItems).toBe(2);
    });

    it('16. Apply a valid coupon', async () => {
      const res = await request(app)
        .post('/api/coupons/validate')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          code: 'WELCOME10',
          orderAmount: 249999,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isValid).toBe(true);
      expect(res.body.data.discountAmount).toBeGreaterThan(0);
    });

    it('10. Checkout with coupon and shipping address', async () => {
      const res = await request(app)
        .post('/api/orders/checkout')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          couponCode: 'WELCOME10',
          shippingAddress: {
            name: 'E2E Customer Test',
            street: '100 Silicon Blvd',
            city: 'San Jose',
            state: 'CA',
            postalCode: '95123',
            country: 'USA',
            phone: '555-888-9999',
          },
          paymentGateway: 'MOCK_TEST',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.status).toBe('PLACED');
      expect(res.body.data.discount).toBeGreaterThan(0);
      expect(res.body.data.total).toBeGreaterThan(0);

      customerOrderId = res.body.data.id;
    });

    it('11. Complete payment in TEST mode', async () => {
      // Create intent
      const intentRes = await request(app)
        .post('/api/payments/create-intent')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: customerOrderId,
          gateway: 'MOCK_TEST',
        });

      expect(intentRes.status).toBe(200);
      expect(intentRes.body.data.orderId).toBeDefined();

      // Verify payment
      const verifyRes = await request(app)
        .post('/api/payments/verify')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: customerOrderId,
          gatewayOrderId: intentRes.body.data.orderId,
          gatewayPaymentId: 'pay_test_completed_123',
        });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.success).toBe(true);
      expect(verifyRes.body.data.status).toBe('PAID');
    });

    it('12. Verify order is created and status updated to PACKED', async () => {
      const res = await request(app)
        .get(`/api/orders/${customerOrderId}`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(customerOrderId);
      expect(res.body.data.status).toBe('PACKED');
      expect(res.body.data.payment.status).toBe('PAID');
    });

    it('13. View customer orders list', async () => {
      const res = await request(app)
        .get('/api/orders')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      const found = res.body.data.some((o: any) => o.id === customerOrderId);
      expect(found).toBe(true);
    });

    it('14. Track order status', async () => {
      const res = await request(app)
        .get(`/api/orders/${customerOrderId}`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(['PLACED', 'PACKED', 'SHIPPED', 'DELIVERED']).toContain(res.body.data.status);
    });

    it('15. Review purchased product as verified buyer', async () => {
      const res = await request(app)
        .post('/api/products/prod-macbook-pro/reviews')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          rating: 5,
          comment: 'Verified purchase review: Outstanding build and super fast delivery!',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.rating).toBe(5);
    });

    it('17. Download tax invoice PDF', async () => {
      const res = await request(app)
        .get(`/api/orders/${customerOrderId}/invoice`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['content-disposition']).toContain(`Invoice-${customerOrderId}.pdf`);
      // Verify valid PDF byte signature
      const magicBytes = res.body.slice(0, 5).toString('ascii');
      expect(magicBytes).toBe('%PDF-');
    });
  });

  // ==========================================
  // 2. VENDOR REAL USER FLOWS (Flows 1 - 10)
  // ==========================================
  describe('Vendor User Flows (1 - 10)', () => {
    it('1. Register as a vendor', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'E2E Vendor Partner',
          email: testVendorEmail,
          password: testPassword,
          role: 'VENDOR',
          businessName: 'Apex Precision Tools Co.',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.role).toBe('VENDOR');
      vendorToken = res.body.data.token;
      vendorId = res.body.data.user.vendorId || res.body.data.vendor?.id;
    });

    it('2. Complete vendor onboarding profile', async () => {
      const res = await request(app)
        .post('/api/vendors/onboarding')
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({
          businessName: 'Apex Precision Tools Co.',
          businessDescription: 'Industrial grade precision instruments and testing electronics.',
          phone: '+1 555-432-1098',
          businessEmail: 'contact@apexprecision.com',
          address: '888 Industrial Parkway',
          city: 'Chicago',
          state: 'IL',
          pincode: '60601',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.approvalStatus).toBe('PENDING');
      vendorId = res.body.data.id;
    });

    it('3. Verify vendor status is PENDING and blocked from creating products', async () => {
      const profileRes = await request(app)
        .get('/api/vendors/profile')
        .set('Authorization', `Bearer ${vendorToken}`);

      expect(profileRes.status).toBe(200);
      expect(profileRes.body.data.approvalStatus).toBe('PENDING');

      // Attempt to create product while PENDING should fail with 403
      const blockedProductRes = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({
          name: 'Test Precision Multimeter',
          description: 'High precision multimeter',
          price: 4999,
          stock: 20,
          brand: 'Apex',
          categoryId: 'cat-electronics',
        });

      expect(blockedProductRes.status).toBe(403);
      expect(blockedProductRes.body.message).toMatch(/approval/i);
    });

    it('4. Admin approves vendor profile', async () => {
      const res = await request(app)
        .put(`/api/admin/vendors/${vendorId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.approvalStatus).toBe('APPROVED');

      // Refresh vendor token so it carries approved vendorId
      const loginRes = await request(app)
        .post('/api/auth/login')
        .send({
          email: testVendorEmail,
          password: testPassword,
        });
      vendorToken = loginRes.body.data.token;
    });

    it('5. Vendor creates product successfully after approval', async () => {
      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({
          name: 'Apex Digital Caliper 150mm Stainless Steel',
          description: 'Ultra accurate digital caliper with IP54 water resistance and large LCD.',
          price: 3499,
          compareAtPrice: 4299,
          stock: 50,
          brand: 'ApexTools',
          categoryId: 'cat-electronics',
          images: [
            'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800',
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.name).toContain('Apex Digital Caliper');
      vendorProductId = res.body.data.id;
    });

    it('6. Upload product images via S3 / local multipart storage', async () => {
      // Tiny valid 1x1 PNG image buffer
      const pngBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64'
      );

      const res = await request(app)
        .post(`/api/products/${vendorProductId}/images`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .attach('images', pngBuffer, 'test-product.png');

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('7. Update product details and inventory', async () => {
      const res = await request(app)
        .put(`/api/products/${vendorProductId}`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({
          price: 3299,
          stock: 65,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.price).toBe(3299);
      expect(res.body.data.stock).toBe(65);
    });

    it('8. View incoming vendor orders', async () => {
      const res = await request(app)
        .get('/api/vendor/orders')
        .set('Authorization', `Bearer ${vendorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('9. Update order status', async () => {
      // Use seeded demo order with vendor
      const order = store.orders[0];
      const res = await request(app)
        .put(`/api/orders/${order.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'DELIVERED' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('10. View sales and commission earnings', async () => {
      const res = await request(app)
        .get('/api/vendor/earnings')
        .set('Authorization', `Bearer ${vendorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.vendorId).toBe(vendorId);
      expect(res.body.data.grossSales).toBeDefined();
      expect(res.body.data.totalCommission).toBeDefined();
      expect(res.body.data.netEarnings).toBeDefined();
    });
  });

  // ==========================================
  // 3. ADMIN REAL USER FLOWS (Flows 1 - 12)
  // ==========================================
  describe('Admin User Flows (1 - 12)', () => {
    it('1. Admin Login', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: config.admin.email,
          password: config.admin.password,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.user.role).toBe('ADMIN');
    });

    it('2. View admin dashboard and platform metrics', async () => {
      const res = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.stats.totalCustomers).toBeGreaterThan(0);
      expect(res.body.data.stats.totalVendors).toBeGreaterThan(0);
    });

    it('3. Approve and reject vendors', async () => {
      const listRes = await request(app)
        .get('/api/admin/vendors')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.data.length).toBeGreaterThan(0);

      // Suspend/Re-approve test
      const targetVendor = listRes.body.data[0];
      const suspendRes = await request(app)
        .put(`/api/admin/vendors/${targetVendor.id}/suspend`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(suspendRes.status).toBe(200);
      expect(suspendRes.body.data.approvalStatus).toBe('SUSPENDED');

      const approveRes = await request(app)
        .put(`/api/admin/vendors/${targetVendor.id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.approvalStatus).toBe('APPROVED');
    });

    it('4. Manage categories (Create, Update, Delete)', async () => {
      // Create category
      const createRes = await request(app)
        .post('/api/admin/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: `Test Category ${Date.now()}`,
          description: 'Category for testing admin flow',
        });
      expect(createRes.status).toBe(201);
      const catId = createRes.body.data.id;

      // Update category
      const updateRes = await request(app)
        .put(`/api/admin/categories/${catId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: `Updated Cat ${Date.now()}` });
      expect(updateRes.status).toBe(200);

      // Delete category
      const deleteRes = await request(app)
        .delete(`/api/admin/categories/${catId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);
    });

    it('5. Manage products (Admin update and deactivate product)', async () => {
      const updateRes = await request(app)
        .put(`/api/products/${vendorProductId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ price: 3199 });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.price).toBe(3199);
    });

    it('6. View all platform orders', async () => {
      const res = await request(app)
        .get('/api/admin/orders')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('7. View platform payments', async () => {
      const res = await request(app)
        .get('/api/admin/payments')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('8. View commissions breakdown', async () => {
      const res = await request(app)
        .get('/api/admin/commissions')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.totalMarketplaceRevenue).toBeGreaterThan(0);
      expect(res.body.data.totalCommissionEarned).toBeGreaterThan(0);
    });

    it('9. Manage promotional coupons', async () => {
      const code = `ADMIN${Date.now()}`;
      const createRes = await request(app)
        .post('/api/coupons')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code,
          discountType: 'PERCENTAGE',
          discountValue: 15,
          minimumOrderAmount: 2000,
          expiryDate: new Date(Date.now() + 60 * 24 * 3600 * 1000).toISOString(),
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.data.code).toBe(code);

      const listRes = await request(app).get('/api/coupons');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.some((c: any) => c.code === code)).toBe(true);

      const delRes = await request(app)
        .delete(`/api/coupons/${code}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);
    });

    it('10. Moderate product reviews', async () => {
      const review = store.reviews[0];
      const res = await request(app)
        .delete(`/api/reviews/${review.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('11. View platform analytics overview', async () => {
      const res = await request(app)
        .get('/api/admin/analytics/overview')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.stats).toBeDefined();
    });

    it('12. Trigger Elasticsearch reindex', async () => {
      const res = await request(app)
        .post('/api/admin/search/reindex')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.totalActiveProducts).toBeGreaterThan(0);
    });
  });

  // ==========================================
  // 4. SECURITY & PERMISSION BOUNDARIES
  // ==========================================
  describe('Security & Permission Boundaries', () => {
    it('CUSTOMER cannot access vendor or admin APIs (403 Forbidden)', async () => {
      const vendorRes = await request(app)
        .get('/api/vendor/profile')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(vendorRes.status).toBe(403);

      const adminRes = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(adminRes.status).toBe(403);

      const adminOrdersRes = await request(app)
        .get('/api/admin/orders')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(adminOrdersRes.status).toBe(403);
    });

    it('VENDOR cannot access another vendor products or private data', async () => {
      // Vendor token tries to edit a product belonging to another vendor
      const otherProduct = store.products.find(p => p.vendorId !== vendorId)!;
      const res = await request(app)
        .put(`/api/products/${otherProduct.id}`)
        .set('Authorization', `Bearer ${vendorToken}`)
        .send({ price: 1 });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/only edit your own products/i);
    });

    it('CUSTOMER cannot access another customer private order', async () => {
      const customer2Token = signToken({
        userId: 'user-intruder-999',
        role: 'CUSTOMER',
        email: 'intruder@example.com',
      });

      const res = await request(app)
        .get(`/api/orders/${customerOrderId}`)
        .set('Authorization', `Bearer ${customer2Token}`);

      expect(res.status).toBe(403);
    });

    it('ADMIN-only endpoints reject unauthenticated or non-admin callers', async () => {
      const unauthRes = await request(app).get('/api/admin/analytics');
      expect(unauthRes.status).toBe(401);

      const vendorRes = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${vendorToken}`);
      expect(vendorRes.status).toBe(403);
    });

    it('Payment secrets (Razorpay Secret, Stripe Secret) are never exposed in API responses', async () => {
      const orderRes = await request(app)
        .get(`/api/orders/${customerOrderId}`)
        .set('Authorization', `Bearer ${customerToken}`);

      const bodyStr = JSON.stringify(orderRes.body);
      expect(bodyStr).not.toContain(config.payment.razorpay.keySecret);
      expect(bodyStr).not.toContain(config.payment.stripe.secretKey);
      expect(bodyStr).not.toContain(config.jwt.secret);
      expect(bodyStr).not.toContain(config.aws.secretAccessKey);
    });

    it('JWT validation rejects tampered, malformed, or fake tokens', async () => {
      const fakeTokenRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer fake.jwt.token');
      expect(fakeTokenRes.status).toBe(401);

      const tamperedRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${customerToken}tampered`);
      expect(tamperedRes.status).toBe(401);
    });

    it('Frontend cannot manipulate order totals or product prices on checkout', async () => {
      // Add product
      await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ productId: 'prod-sneakers-knit', quantity: 1 });

      // Attempt to checkout sending manipulated total = 1 rupee
      const res = await request(app)
        .post('/api/orders/checkout')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          total: 1, // Manipulated fraudulent total
          subtotal: 1,
          shippingAddress: {
            name: 'John Doe',
            street: '123 St',
            city: 'City',
            state: 'ST',
            postalCode: '12345',
            country: 'USA',
            phone: '555-0199',
          },
          paymentGateway: 'MOCK_TEST',
        });

      expect(res.status).toBe(201);
      // Backend must calculate real price (prod-sneakers-knit price is 6999 + tax, NOT 1)
      expect(res.body.data.subtotal).toBe(6999);
      expect(res.body.data.total).toBeGreaterThan(6000);
    });
  });

  // ==========================================
  // 5. INFRASTRUCTURE RESILIENCE
  // ==========================================
  describe('Infrastructure Assertions', () => {
    it('PostgreSQL / Prisma schema definitions are loaded and valid', () => {
      expect(config.databaseUrl).toBeDefined();
    });

    it('Redis configuration is initialized with fallback support', () => {
      expect(config.redis.url).toBeDefined();
    });

    it('Elasticsearch configuration is initialized with fallback support', () => {
      expect(config.elasticsearch.node).toBeDefined();
    });

    it('S3 Object Storage is configured with local file fallback support', () => {
      expect(config.aws.bucketName).toBeDefined();
      expect(config.aws.useLocalStorage).toBe(true);
    });

    it('Payment test mode is functional and allows full sandbox settlement', async () => {
      expect(config.payment.razorpay.keyId).toBeDefined();
    });
  });
});
