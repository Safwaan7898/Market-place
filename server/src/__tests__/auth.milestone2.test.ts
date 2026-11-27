import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import { store } from '../utils/mockStore';
import { config } from '../config/env';

describe('Milestone 2: Authentication, JWT & Role-Based Access Control', () => {
  beforeAll(() => {
    store.reset();
  });

  let customerToken: string;
  let vendorToken: string;
  let adminToken: string;

  // ==========================================
  // 1. REGISTRATION TESTS
  // ==========================================
  describe('1. Registration (/api/auth/register)', () => {
    it('should successfully register a new CUSTOMER with hashed password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Customer',
          email: 'alice@example.com',
          password: 'Password@123',
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user).toBeDefined();
      expect(res.body.data.user.email).toBe('alice@example.com');
      expect(res.body.data.user.role).toBe('CUSTOMER');
      // Crucial security check: password or passwordHash must NEVER be returned
      expect(res.body.data.user.password).toBeUndefined();
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('should reject duplicate email with 409 Conflict', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Alice Duplicate',
          email: 'alice@example.com',
          password: 'Password@123',
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/already registered/i);
    });

    it('should reject invalid email format with 422 Unprocessable Entity', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Invalid Email User',
          email: 'not-an-email',
          password: 'Password@123',
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });

    it('should reject weak password (too short or missing required pattern) with 422', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Weak Password User',
          email: 'weakpass@example.com',
          password: '123',
          role: 'CUSTOMER',
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });

    it('should register a VENDOR in PENDING approval status', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Bob Artisan',
          email: 'bob@artisanshop.com',
          password: 'Password@123',
          role: 'VENDOR',
          businessName: 'Artisan Workshop',
          businessDescription: 'Custom woodwork and ceramics',
          phone: '+1 555-0192',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('VENDOR');
      expect(res.body.data.user.vendor).toBeDefined();
      expect(res.body.data.user.vendor.businessName).toBe('Artisan Workshop');
      expect(res.body.data.user.vendor.approvalStatus).toBe('PENDING');
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('should STRICTLY FORBID self-registration as ADMIN (return 422)', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Fake Admin Hacker',
          email: 'fakeadmin@hacker.io',
          password: 'Password@123',
          role: 'ADMIN',
        });

      // Role enum only allows CUSTOMER or VENDOR during public registration
      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });
  });

  // ==========================================
  // 2. LOGIN TESTS
  // ==========================================
  describe('2. Login (/api/auth/login)', () => {
    it('should authenticate seeded CUSTOMER and return valid JWT', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'customer@marketplace.com',
          password: 'Customer@123456',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.role).toBe('CUSTOMER');
      expect(res.body.data.user.passwordHash).toBeUndefined();

      customerToken = res.body.data.token;
    });

    it('should authenticate seeded VENDOR and return valid JWT', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'vendor1@marketplace.com',
          password: 'Vendor@123456',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.role).toBe('VENDOR');
      expect(res.body.data.user.vendor.approvalStatus).toBe('APPROVED');

      vendorToken = res.body.data.token;
    });

    it('should authenticate seeded ADMIN using credentials from env', async () => {
      const adminEmail = process.env.ADMIN_EMAIL || 'admin@marketplace.com';
      const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: adminEmail,
          password: adminPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.role).toBe('ADMIN');

      adminToken = res.body.data.token;
    });

    it('should reject login with wrong password (401 Unauthorized)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'customer@marketplace.com',
          password: 'WrongPassword999!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/invalid (credentials|email or password)/i);
    });

    it('should reject login for non-existent email (401 Unauthorized)', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'ghost_user_9999@marketplace.com',
          password: 'Password@123',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  // ==========================================
  // 3. CURRENT USER & LOGOUT
  // ==========================================
  describe('3. Current User & Logout (/api/auth/me, /api/auth/logout)', () => {
    it('GET /api/auth/me should return current user profile with valid Bearer token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe('customer@marketplace.com');
      expect(res.body.data.passwordHash).toBeUndefined();
    });

    it('GET /api/auth/me without token should return 401 Unauthorized', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('POST /api/auth/logout should return 200 with success message', async () => {
      const res = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ==========================================
  // 4. JWT INTEGRITY & EXPIRATION
  // ==========================================
  describe('4. JWT Token Verification & Security', () => {
    it('should reject request with malformed / invalid JWT (401)', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer totally.invalid.jwttoken');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should reject request signed with wrong secret (401)', async () => {
      const fakeToken = jwt.sign(
        { userId: 'fake-id', role: 'ADMIN' },
        'wrong-secret-key-12345678901234567890',
        { expiresIn: '1h' }
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${fakeToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should reject expired JWT token (401 with Token expired message)', async () => {
      const expiredToken = jwt.sign(
        { userId: 'expired-user-id', role: 'CUSTOMER' },
        config.jwt.secret,
        { expiresIn: '-1s' } // Expired 1 second ago
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/expired/i);
    });
  });

  // ==========================================
  // 5. ROLE-BASED ACCESS CONTROL (RBAC) TEST ROUTES
  // ==========================================
  describe('5. Role-Based Access Control Verification (/api/test/*)', () => {
    describe('CUSTOMER Role Access Tests', () => {
      it('Customer CAN access /api/test/customer (200 OK)', async () => {
        const res = await request(app)
          .get('/api/test/customer')
          .set('Authorization', `Bearer ${customerToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.user.role).toBe('CUSTOMER');
      });

      it('Customer CANNOT access /api/test/vendor (403 Forbidden)', async () => {
        const res = await request(app)
          .get('/api/test/vendor')
          .set('Authorization', `Bearer ${customerToken}`);

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.message).toMatch(/forbidden/i);
      });

      it('Customer CANNOT access /api/test/admin (403 Forbidden)', async () => {
        const res = await request(app)
          .get('/api/test/admin')
          .set('Authorization', `Bearer ${customerToken}`);

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.message).toMatch(/forbidden/i);
      });
    });

    describe('VENDOR Role Access Tests', () => {
      it('Vendor CAN access /api/test/vendor (200 OK)', async () => {
        const res = await request(app)
          .get('/api/test/vendor')
          .set('Authorization', `Bearer ${vendorToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.user.role).toBe('VENDOR');
      });

      it('Vendor CANNOT access /api/test/customer (403 Forbidden)', async () => {
        const res = await request(app)
          .get('/api/test/customer')
          .set('Authorization', `Bearer ${vendorToken}`);

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.message).toMatch(/forbidden/i);
      });

      it('Vendor CANNOT access /api/test/admin (403 Forbidden)', async () => {
        const res = await request(app)
          .get('/api/test/admin')
          .set('Authorization', `Bearer ${vendorToken}`);

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.message).toMatch(/forbidden/i);
      });
    });

    describe('ADMIN Role Access Tests', () => {
      it('Admin CAN access /api/test/admin (200 OK)', async () => {
        const res = await request(app)
          .get('/api/test/admin')
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.user.role).toBe('ADMIN');
      });

      it('Admin receives 403 on strictly scoped /api/test/customer endpoint', async () => {
        const resCust = await request(app)
          .get('/api/test/customer')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resCust.status).toBe(403);
      });

      it('Admin receives 403 on strictly scoped /api/test/vendor endpoint', async () => {
        const resVend = await request(app)
          .get('/api/test/vendor')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resVend.status).toBe(403);
      });
    });

    describe('Unauthenticated Requests to RBAC routes', () => {
      it('Anonymous request to /api/test/customer returns 401 Unauthorized', async () => {
        const res = await request(app).get('/api/test/customer');
        expect(res.status).toBe(401);
      });

      it('Anonymous request to /api/test/vendor returns 401 Unauthorized', async () => {
        const res = await request(app).get('/api/test/vendor');
        expect(res.status).toBe(401);
      });

      it('Anonymous request to /api/test/admin returns 401 Unauthorized', async () => {
        const res = await request(app).get('/api/test/admin');
        expect(res.status).toBe(401);
      });
    });
  });
});
