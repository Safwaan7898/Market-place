import request from 'supertest';
import app from '../app';
import { store } from '../utils/mockStore';

describe('Multi-Vendor Marketplace Integration Test Suite', () => {
  beforeAll(() => {
    store.reset();
  });

  let customerToken: string;
  let approvedVendorToken: string;
  let pendingVendorToken: string;
  let adminToken: string;

  let createdProductId: string;
  let createdOrderId: string;

  describe('1. Health Check & API Docs', () => {
    it('GET /api/health should return 200 OK', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });

  describe('2. Authentication & JWT Tokens', () => {
    it('POST /api/auth/register should register a new customer', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Test Customer',
        email: 'testcust@marketplace.com',
        password: 'Password@123',
        role: 'CUSTOMER',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.role).toBe('CUSTOMER');
    });

    it('POST /api/auth/register should register a new vendor in PENDING status', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'New Seller',
        email: 'newseller@marketplace.com',
        password: 'Password@123',
        role: 'VENDOR',
        businessName: 'Novelty Crafts',
        businessDescription: 'Handmade modern crafts and ceramics',
        phone: '+1 555-901-2299',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('VENDOR');
      expect(res.body.data.user.vendor.approvalStatus).toBe('PENDING');
    });

    it('POST /api/auth/login should authenticate Customer and return JWT', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'customer@marketplace.com',
        password: 'Customer@123456',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      customerToken = res.body.data.token;
    });

    it('POST /api/auth/login should authenticate Approved Vendor and return JWT', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'vendor1@marketplace.com',
        password: 'Vendor@123456',
      });

      expect(res.status).toBe(200);
      expect(res.body.data.user.role).toBe('VENDOR');
      expect(res.body.data.user.vendor.approvalStatus).toBe('APPROVED');
      approvedVendorToken = res.body.data.token;
    });

    it('POST /api/auth/login should authenticate Pending Vendor and return JWT', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'vendor3@marketplace.com',
        password: 'Vendor@123456',
      });

      expect(res.status).toBe(200);
      expect(res.body.data.user.role).toBe('VENDOR');
      expect(res.body.data.user.vendor.approvalStatus).toBe('PENDING');
      pendingVendorToken = res.body.data.token;
    });

    it('POST /api/auth/login should authenticate Admin and return JWT', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'admin@marketplace.com',
        password: 'Admin@123456',
      });

      expect(res.status).toBe(200);
      expect(res.body.data.user.role).toBe('ADMIN');
      adminToken = res.body.data.token;
    });

    it('POST /api/auth/login with wrong password should fail with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'customer@marketplace.com',
        password: 'WrongPassword123',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('GET /api/auth/me should return authenticated user profile', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.email).toBe('customer@marketplace.com');
    });
  });

  describe('3. Role-Based Access Control (RBAC)', () => {
    it('Customer should be forbidden from creating products (Vendor only)', async () => {
      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          name: 'Unauthorized Product',
          categoryId: 'cat-electronics',
          price: 1000,
          stock: 10,
          brand: 'Fake',
          description: 'This should fail',
          images: ['https://example.com/test.jpg'],
        });

      expect(res.status).toBe(403);
    });

    it('Customer should be forbidden from accessing admin analytics', async () => {
      const res = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(403);
    });

    it('Admin should be authorized to access admin analytics', async () => {
      const res = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.stats).toBeDefined();
    });

    it('Pending Vendor should be blocked from creating products until approved', async () => {
      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${pendingVendorToken}`)
        .send({
          name: 'Blocked Product',
          categoryId: 'cat-electronics',
          price: 1500,
          stock: 5,
          brand: 'PendingBrand',
          description: 'Should be blocked until approval',
          images: ['https://example.com/test.jpg'],
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('PENDING');
    });
  });

  describe('4. Products CRUD & Search Filters', () => {
    it('GET /api/products should return seeded products list with pagination', async () => {
      const res = await request(app).get('/api/products?limit=10');
      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeGreaterThan(0);
      expect(res.body.data.total).toBeGreaterThan(0);
    });

    it('GET /api/products/search with query and price filters should filter properly', async () => {
      const res = await request(app).get('/api/products/search?q=Headphones&minPrice=1000&maxPrice=50000');
      expect(res.status).toBe(200);
      expect(res.body.data.items).toBeDefined();
    });

    it('Approved vendor can create a new product', async () => {
      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${approvedVendorToken}`)
        .send({
          name: 'NoiseShield Pro Studio Headphones',
          categoryId: 'cat-electronics',
          brand: 'AudioPro',
          price: 14999,
          compareAtPrice: 17999,
          stock: 50,
          description: 'Studio monitoring closed-back headphones with 45mm neodymium drivers.',
          images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80'],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.id).toBeDefined();
      createdProductId = res.body.data.id;
    });

    it('GET /api/products/:id should return created product details', async () => {
      const res = await request(app).get(`/api/products/${createdProductId}`);
      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('NoiseShield Pro Studio Headphones');
    });

    it('Approved vendor can update product price and stock', async () => {
      const res = await request(app)
        .put(`/api/products/${createdProductId}`)
        .set('Authorization', `Bearer ${approvedVendorToken}`)
        .send({
          price: 13999,
          stock: 65,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.price).toBe(13999);
      expect(res.body.data.stock).toBe(65);
    });
  });

  describe('5. Shopping Cart Operations (Redis / Store)', () => {
    it('POST /api/cart/items should add an item to the shopping cart', async () => {
      const res = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          productId: 'prod-macbook-pro',
          quantity: 1,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBe(1);
      expect(res.body.data.subtotal).toBe(249999);
    });

    it('Adding more than available stock should fail with 400', async () => {
      const res = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          productId: 'prod-macbook-pro',
          quantity: 9999, // Exceeds 25 units in stock
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('stock');
    });

    it('GET /api/cart should retrieve active customer cart', async () => {
      const res = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBe(1);
    });
  });

  describe('6. Coupon Validation & Calculations', () => {
    it('POST /api/coupons/validate should validate WELCOME10 coupon correctly', async () => {
      const res = await request(app)
        .post('/api/coupons/validate')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          code: 'WELCOME10',
          orderAmount: 5000,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.isValid).toBe(true);
      expect(res.body.data.discountAmount).toBe(500); // 10% of 5000
      expect(res.body.data.finalAmount).toBe(4500);
    });

    it('Expired or invalid coupon should fail', async () => {
      const res = await request(app)
        .post('/api/coupons/validate')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          code: 'NON_EXISTENT_COUPON',
          orderAmount: 5000,
        });

      expect(res.status).toBe(400);
    });
  });

  describe('7. Multi-Vendor Checkout, Orders & Commissions', () => {
    it('Add a second item from another vendor to cart (Multi-vendor order)', async () => {
      const res = await request(app)
        .post('/api/cart/items')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          productId: 'prod-linen-jacket', // Vendor: Urban Threads & Style
          quantity: 1,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBe(2);
    });

    it('POST /api/orders/checkout should calculate totals on backend and create multi-vendor order', async () => {
      const res = await request(app)
        .post('/api/orders/checkout')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          couponCode: 'WELCOME10',
          shippingAddress: {
            name: 'John Doe',
            street: '456 Tech Ave',
            city: 'San Francisco',
            state: 'CA',
            postalCode: '94105',
            country: 'USA',
            phone: '+1 555-123-4567',
          },
          paymentGateway: 'RAZORPAY',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.orderNumber).toBeDefined();
      expect(res.body.data.items.length).toBe(2);
      expect(res.body.data.total).toBeGreaterThan(0);
      createdOrderId = res.body.data.id;
    });

    it('Payment verification should mark order as PACKED and confirm payment', async () => {
      const res = await request(app)
        .post('/api/payments/verify')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: createdOrderId,
          gatewayPaymentId: 'test_pay_abc123',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('PAID');
    });

    it('GET /api/vendor/earnings should display vendor gross sales and commission split', async () => {
      const res = await request(app)
        .get('/api/vendor/earnings')
        .set('Authorization', `Bearer ${approvedVendorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.grossSales).toBeGreaterThan(0);
      expect(res.body.data.totalCommission).toBeGreaterThan(0);
      expect(res.body.data.netEarnings).toBeGreaterThan(0);
    });
  });

  describe('8. PDF Invoice Generation & Verified Reviews', () => {
    it('GET /api/orders/:id/invoice should stream a valid PDF invoice buffer', async () => {
      const res = await request(app)
        .get(`/api/orders/${createdOrderId}/invoice`)
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
    });

    it('Customer who purchased product can submit a verified review', async () => {
      const res = await request(app)
        .post('/api/reviews')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          productId: 'prod-linen-jacket',
          rating: 5,
          comment: 'Outstanding tailored linen quality, fits true to size and looks great!',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.rating).toBe(5);
    });

    it('Customer who did NOT purchase product is blocked from reviewing', async () => {
      const res = await request(app)
        .post('/api/reviews')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          productId: 'prod-espresso-machine', // Not in this customer's orders
          rating: 4,
          comment: 'Looks cool from photos',
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('Verified Purchase Required');
    });
  });

  describe('9. Admin Vendor Approval & Governance', () => {
    it('Admin can approve a pending vendor', async () => {
      const res = await request(app)
        .put('/api/admin/vendors/vendor-home/status')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'APPROVED' });

      expect(res.status).toBe(200);
      expect(res.body.data.approvalStatus).toBe('APPROVED');
    });
  });
});
