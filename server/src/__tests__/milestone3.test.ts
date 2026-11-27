import request from 'supertest';
import app from '../app';
import { store } from '../utils/mockStore';

describe('Milestone 3: Vendor Onboarding, Product CRUD & S3 Image Upload Test Suite', () => {
  beforeAll(() => {
    store.reset();
  });

  let customerToken: string;
  let approvedVendorToken: string;
  let pendingVendorToken: string;
  let secondApprovedVendorToken: string;
  let adminToken: string;

  let createdProductId: string;
  let createdProductImageId: string;
  let createdCategoryId: string;

  // ========================================================
  // 0. AUTHENTICATION SETUP
  // ========================================================
  describe('0. Authentication Setup', () => {
    it('should authenticate Customer, Approved Vendor, Pending Vendor, and Admin', async () => {
      // 1. Customer
      const custRes = await request(app).post('/api/auth/login').send({
        email: 'customer@marketplace.com',
        password: 'Customer@123456',
      });
      expect(custRes.status).toBe(200);
      customerToken = custRes.body.data.token;

      // 2. Approved Vendor 1 (vendor-techhub)
      const v1Res = await request(app).post('/api/auth/login').send({
        email: 'vendor1@marketplace.com',
        password: 'Vendor@123456',
      });
      expect(v1Res.status).toBe(200);
      expect(v1Res.body.data.user.vendor.approvalStatus).toBe('APPROVED');
      approvedVendorToken = v1Res.body.data.token;

      // 3. Approved Vendor 2 (vendor-style)
      const v2Res = await request(app).post('/api/auth/login').send({
        email: 'vendor2@marketplace.com',
        password: 'Vendor@123456',
      });
      expect(v2Res.status).toBe(200);
      expect(v2Res.body.data.user.vendor.approvalStatus).toBe('APPROVED');
      secondApprovedVendorToken = v2Res.body.data.token;

      // 4. Pending Vendor (vendor-home)
      const v3Res = await request(app).post('/api/auth/login').send({
        email: 'vendor3@marketplace.com',
        password: 'Vendor@123456',
      });
      expect(v3Res.status).toBe(200);
      expect(v3Res.body.data.user.vendor.approvalStatus).toBe('PENDING');
      pendingVendorToken = v3Res.body.data.token;

      // 5. Admin
      const adminEmail = process.env.ADMIN_EMAIL || 'admin@marketplace.com';
      const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';
      const adminRes = await request(app).post('/api/auth/login').send({
        email: adminEmail,
        password: adminPassword,
      });
      expect(adminRes.status).toBe(200);
      adminToken = adminRes.body.data.token;
    });
  });

  // ========================================================
  // 1. VENDOR ONBOARDING & PROFILE MANAGEMENT (Section 2 & 3)
  // ========================================================
  describe('1. Vendor Onboarding & Profile Management', () => {
    it('POST /api/vendors/onboarding should submit vendor details and default to PENDING status', async () => {
      const res = await request(app)
        .post('/api/vendors/onboarding')
        .set('Authorization', `Bearer ${pendingVendorToken}`)
        .send({
          businessName: 'HomeComforts Updated Co.',
          businessDescription: 'Eco-friendly Scandinavian furniture and bespoke pottery',
          phone: '+1 555-900-1122',
          businessEmail: 'contact@homecomforts.org',
          address: '400 Timberline Way',
          city: 'Austin',
          state: 'TX',
          pincode: '78704',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.businessName).toBe('HomeComforts Updated Co.');
      expect(res.body.data.approvalStatus).toBe('PENDING');
    });

    it('GET /api/vendors/profile should return current vendor profile and status', async () => {
      const res = await request(app)
        .get('/api/vendors/profile')
        .set('Authorization', `Bearer ${pendingVendorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.businessName).toBe('HomeComforts Updated Co.');
      expect(res.body.data.city).toBe('Austin');
      expect(res.body.data.approvalStatus).toBe('PENDING');
    });

    it('PUT /api/vendors/profile should update business details without allowing vendor to alter approvalStatus', async () => {
      const res = await request(app)
        .put('/api/vendors/profile')
        .set('Authorization', `Bearer ${pendingVendorToken}`)
        .send({
          businessDescription: 'Refined handcrafted furniture and organic ceramics',
          approvalStatus: 'APPROVED', // Malicious attempt to self-approve!
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.businessDescription).toBe('Refined handcrafted furniture and organic ceramics');
      // Status MUST remain PENDING
      expect(res.body.data.approvalStatus).toBe('PENDING');
    });

    it('Customer should be blocked from accessing vendor onboarding routes (403)', async () => {
      const res = await request(app)
        .get('/api/vendors/profile')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(403);
    });
  });

  // ========================================================
  // 2. ADMIN VENDOR GOVERNANCE & APPROVAL WORKFLOW (Section 4)
  // ========================================================
  describe('2. Admin Vendor Governance & Approval Workflow', () => {
    let pendingVendorId: string;

    it('GET /api/admin/vendors should list all registered vendors with status', async () => {
      const res = await request(app)
        .get('/api/admin/vendors')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);

      const target = res.body.data.find((v: any) => v.approvalStatus === 'PENDING');
      expect(target).toBeDefined();
      pendingVendorId = target.id;
    });

    it('GET /api/admin/vendors/:id should return single vendor details', async () => {
      const res = await request(app)
        .get(`/api/admin/vendors/${pendingVendorId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(pendingVendorId);
      expect(res.body.data.approvalStatus).toBe('PENDING');
    });

    it('PUT /api/admin/vendors/:id/approve should transition PENDING vendor to APPROVED', async () => {
      const res = await request(app)
        .put(`/api/admin/vendors/${pendingVendorId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.approvalStatus).toBe('APPROVED');
    });

    it('PUT /api/admin/vendors/:id/reject should fail on already APPROVED vendor (400)', async () => {
      const res = await request(app)
        .put(`/api/admin/vendors/${pendingVendorId}/reject`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/cannot reject an already approved/i);
    });

    it('PUT /api/admin/vendors/:id/suspend should suspend an APPROVED vendor', async () => {
      const res = await request(app)
        .put(`/api/admin/vendors/${pendingVendorId}/suspend`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.approvalStatus).toBe('SUSPENDED');
    });

    it('Re-approving the suspended vendor should restore APPROVED status', async () => {
      const res = await request(app)
        .put(`/api/admin/vendors/${pendingVendorId}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.approvalStatus).toBe('APPROVED');
    });
  });

  // ========================================================
  // 3. CATEGORY MANAGEMENT (Section 6)
  // ========================================================
  describe('3. Category Management', () => {
    it('POST /api/admin/categories should allow Admin to create a category', async () => {
      const res = await request(app)
        .post('/api/admin/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Gaming & VR',
          slug: 'gaming-vr',
          description: 'Next-gen gaming consoles, VR headsets, and ergonomic gaming chairs.',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Gaming & VR');
      createdCategoryId = res.body.data.id;
    });

    it('POST /api/admin/categories with duplicate name or slug should return 409 Conflict', async () => {
      const res = await request(app)
        .post('/api/admin/categories')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Gaming & VR',
          slug: 'gaming-vr',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('Non-admin users should be forbidden from creating categories (403)', async () => {
      const res = await request(app)
        .post('/api/admin/categories')
        .set('Authorization', `Bearer ${approvedVendorToken}`)
        .send({
          name: 'Hacked Category',
          slug: 'hacked-category',
        });

      expect(res.status).toBe(403);
    });

    it('GET /api/categories should return public active categories', async () => {
      const res = await request(app).get('/api/categories');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      const found = res.body.data.find((c: any) => c.slug === 'gaming-vr');
      expect(found).toBeDefined();
    });

    it('PUT /api/admin/categories/:id should allow Admin to update category', async () => {
      const res = await request(app)
        .put(`/api/admin/categories/${createdCategoryId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          description: 'Updated: Next-generation gaming gear and haptic VR devices.',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.description).toMatch(/Updated: Next-generation/i);
    });
  });

  // ========================================================
  // 4. PRODUCT CRUD & OWNERSHIP ENFORCEMENT (Section 8-11 & 23)
  // ========================================================
  describe('4. Product CRUD & Ownership Enforcement', () => {
    it('Customer CANNOT create products (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          name: 'Customer Illegal Product',
          categoryId: createdCategoryId,
          brand: 'NoBrand',
          price: 99.99,
          stock: 5,
          description: 'This should be strictly blocked by role check',
        });

      expect(res.status).toBe(403);
    });

    it('Approved vendor can create a new product', async () => {
      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${approvedVendorToken}`)
        .send({
          name: 'Apex Pro Mechanical Keyboard',
          brand: 'SteelSeries',
          categoryId: createdCategoryId,
          price: 1899.0,
          compareAtPrice: 2299.0,
          stock: 25,
          description: 'OmniPoint 2.0 adjustable hypermagnetic switches with OLED smart display.',
          images: [
            'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&auto=format&fit=crop&q=80',
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Apex Pro Mechanical Keyboard');
      expect(res.body.data.slug).toBeDefined();
      expect(res.body.data.stock).toBe(25);
      expect(res.body.data.images.length).toBe(1);

      createdProductId = res.body.data.id;
    });

    it('GET /api/products should support server-side pagination, search, and category filter', async () => {
      const res = await request(app)
        .get('/api/products')
        .query({ category: createdCategoryId, page: 1, limit: 12 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toBeDefined();
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
    });

    it('GET /api/products/:id should return complete product details with images & vendor info', async () => {
      const res = await request(app).get(`/api/products/${createdProductId}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(createdProductId);
      expect(res.body.data.vendor).toBeDefined();
      expect(res.body.data.images.length).toBeGreaterThanOrEqual(1);
    });

    it('Vendor A can edit their own product (200 OK)', async () => {
      const res = await request(app)
        .put(`/api/products/${createdProductId}`)
        .set('Authorization', `Bearer ${approvedVendorToken}`)
        .send({
          price: 1799.0,
          stock: 40,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.price).toBe(1799.0);
      expect(res.body.data.stock).toBe(40);
    });

    it('SECURITY: Vendor B CANNOT edit Vendor A product (403 Forbidden)', async () => {
      const res = await request(app)
        .put(`/api/products/${createdProductId}`)
        .set('Authorization', `Bearer ${secondApprovedVendorToken}`)
        .send({
          price: 10.0, // Malicious attempt to change competitor price!
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/only edit your own products/i);
    });

    it('SECURITY: Vendor B CANNOT delete Vendor A product (403 Forbidden)', async () => {
      const res = await request(app)
        .delete(`/api/products/${createdProductId}`)
        .set('Authorization', `Bearer ${secondApprovedVendorToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('Safe product deactivation / soft deletion (isActive = false)', async () => {
      const res = await request(app)
        .delete(`/api/products/${createdProductId}`)
        .set('Authorization', `Bearer ${approvedVendorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify the product still exists in store but is deactivated
      const checkRes = await request(app).get(`/api/products/${createdProductId}`);
      expect(checkRes.status).toBe(200);
      expect(checkRes.body.data.isActive).toBe(false);
    });
  });

  // ========================================================
  // 5. PRODUCT IMAGE MANAGEMENT & S3 UPLOAD (Section 13-15)
  // ========================================================
  describe('5. Product Image Management & S3 Integration', () => {
    // Re-activate product for image tests
    beforeAll(async () => {
      await request(app)
        .put(`/api/products/${createdProductId}`)
        .set('Authorization', `Bearer ${approvedVendorToken}`)
        .send({ isActive: true });
    });

    it('POST /api/products/:id/images should upload image buffer and attach to product', async () => {
      // Simulate multipart JPEG image upload
      const dummyImageBuffer = Buffer.from('fake-image-bytes-jpeg-content');

      const res = await request(app)
        .post(`/api/products/${createdProductId}/images`)
        .set('Authorization', `Bearer ${approvedVendorToken}`)
        .attach('images', dummyImageBuffer, 'sample-photo.jpg');

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);

      const added = res.body.data[res.body.data.length - 1];
      expect(added.url).toBeDefined();
      createdProductImageId = added.id;
    });

    it('POST /api/products/:id/images should reject unsupported file types (e.g. text/plain)', async () => {
      const textBuffer = Buffer.from('some text content');

      const res = await request(app)
        .post(`/api/products/${createdProductId}/images`)
        .set('Authorization', `Bearer ${approvedVendorToken}`)
        .attach('images', textBuffer, 'document.txt');

      // Multer filter rejects non-image with 500/400
      expect(res.status).toBeGreaterThanOrEqual(400);
    });

    it('PUT /api/products/:id/images/:imageId/primary should set the target image as primary', async () => {
      const res = await request(app)
        .put(`/api/products/${createdProductId}/images/${createdProductImageId}/primary`)
        .set('Authorization', `Bearer ${approvedVendorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const primary = res.body.data.find((img: any) => img.id === createdProductImageId);
      expect(primary.isPrimary).toBe(true);
    });

    it('SECURITY: Vendor B CANNOT delete or modify Vendor A product images (403)', async () => {
      const res = await request(app)
        .delete(`/api/products/${createdProductId}/images/${createdProductImageId}`)
        .set('Authorization', `Bearer ${secondApprovedVendorToken}`);

      expect(res.status).toBe(403);
    });

    it('Owner vendor can delete image from product', async () => {
      const res = await request(app)
        .delete(`/api/products/${createdProductId}/images/${createdProductImageId}`)
        .set('Authorization', `Bearer ${approvedVendorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const exists = res.body.data.some((img: any) => img.id === createdProductImageId);
      expect(exists).toBe(false);
    });
  });
});
