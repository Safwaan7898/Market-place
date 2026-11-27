import request from 'supertest';
import app from '../app';
import { signToken } from '../utils/jwt';
import { store } from '../utils/mockStore';

describe('Milestone 4 — Search, Filtering, Synchronization & Offline Resilience', () => {
  let adminToken: string;
  let vendorToken: string;
  let customerToken: string;

  beforeAll(() => {
    adminToken = signToken({
      userId: 'usr-admin-1',
      role: 'ADMIN',
      email: 'admin@marketplace.com',
    });

    vendorToken = signToken({
      userId: 'usr-vendor-1',
      role: 'VENDOR',
      email: 'apple@marketplace.com',
      vendorId: 'vnd-1',
    });

    customerToken = signToken({
      userId: 'usr-customer-1',
      role: 'CUSTOMER',
      email: 'customer@example.com',
    });
  });

  describe('1. Full-Text Search & Multi-Field Matching', () => {
    it('GET /api/products/search should find products matching keyword in name', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ q: 'Laptop' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toBeDefined();
      expect(res.body.data.items.length).toBeGreaterThan(0);
      const allMatch = res.body.data.items.some((p: any) =>
        p.name.toLowerCase().includes('laptop') || p.description.toLowerCase().includes('laptop')
      );
      expect(allMatch).toBe(true);
    });

    it('GET /api/products/search should find products matching keyword in brand', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ q: 'AeroTech' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const hasBrand = res.body.data.items.some(
        (p: any) =>
          p.brand.toLowerCase() === 'aerotech' ||
          p.name.toLowerCase().includes('aerotech') ||
          p.description.toLowerCase().includes('aerotech')
      );
      expect(hasBrand).toBe(true);
    });

    it('GET /api/products/search should handle case-insensitive and empty queries', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ q: 'sOuNdMaStEr' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBeGreaterThan(0);

      const emptyRes = await request(app).get('/api/products/search');
      expect(emptyRes.status).toBe(200);
      expect(emptyRes.body.data.items.length).toBeGreaterThan(0);
    });
  });

  describe('2. Multi-Faceted Filtering', () => {
    it('should filter products by category', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ category: 'cat-electronics' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.items.forEach((p: any) => {
        expect(p.categoryId === 'cat-electronics' || p.category?.slug === 'electronics').toBe(true);
      });
    });

    it('should filter products by brand', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ brand: 'AeroTech' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.items.forEach((p: any) => {
        expect(p.brand.toLowerCase()).toBe('aerotech');
      });
    });

    it('should filter products by price range (minPrice & maxPrice)', async () => {
      const minPrice = 5000;
      const maxPrice = 50000;
      const res = await request(app)
        .get('/api/products/search')
        .query({ minPrice, maxPrice });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.items.forEach((p: any) => {
        expect(p.price).toBeGreaterThanOrEqual(minPrice);
        expect(p.price).toBeLessThanOrEqual(maxPrice);
      });
    });

    it('should filter products by minimum rating', async () => {
      const minRating = 4.0;
      const res = await request(app)
        .get('/api/products/search')
        .query({ minRating });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.items.forEach((p: any) => {
        expect(p.rating).toBeGreaterThanOrEqual(minRating);
      });
    });

    it('should filter products by availability (in-stock only)', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ availability: 'true' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.items.forEach((p: any) => {
        expect(p.stock).toBeGreaterThan(0);
      });
    });

    it('should filter products by vendorId', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ vendorId: 'vnd-1' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.items.forEach((p: any) => {
        expect(p.vendorId).toBe('vnd-1');
      });
    });
  });

  describe('3. Sorting & Pagination', () => {
    it('should sort products by price ascending', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ sort: 'price_asc' });

      expect(res.status).toBe(200);
      const items = res.body.data.items;
      for (let i = 0; i < items.length - 1; i++) {
        expect(items[i].price).toBeLessThanOrEqual(items[i + 1].price);
      }
    });

    it('should sort products by price descending', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ sort: 'price_desc' });

      expect(res.status).toBe(200);
      const items = res.body.data.items;
      for (let i = 0; i < items.length - 1; i++) {
        expect(items[i].price).toBeGreaterThanOrEqual(items[i + 1].price);
      }
    });

    it('should sort products by rating descending', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ sort: 'rating' });

      expect(res.status).toBe(200);
      const items = res.body.data.items;
      for (let i = 0; i < items.length - 1; i++) {
        expect(items[i].rating).toBeGreaterThanOrEqual(items[i + 1].rating);
      }
    });

    it('should paginate search results accurately', async () => {
      const res = await request(app)
        .get('/api/products/search')
        .query({ page: 1, limit: 2 });

      expect(res.status).toBe(200);
      expect(res.body.data.page).toBe(1);
      expect(res.body.data.limit).toBe(2);
      expect(res.body.data.items.length).toBeLessThanOrEqual(2);
      expect(res.body.data.totalPages).toBeGreaterThanOrEqual(1);
    });

    it('should never return inactive products in public search', async () => {
      // Find an active product and deactivate it
      const prod = store.products[0];
      const previousState = prod.isActive;
      prod.isActive = false;

      const res = await request(app)
        .get('/api/products/search')
        .query({ q: prod.name });

      expect(res.status).toBe(200);
      const found = res.body.data.items.some((p: any) => p.id === prod.id);
      expect(found).toBe(false);

      // Restore state
      prod.isActive = previousState;
    });
  });

  describe('4. Admin Search Reindexing Endpoint', () => {
    it('POST /api/admin/search/reindex should reject unauthorized requests', async () => {
      const res = await request(app).post('/api/admin/search/reindex');
      expect(res.status).toBe(401);
    });

    it('POST /api/admin/search/reindex should reject customer role with 403', async () => {
      const res = await request(app)
        .post('/api/admin/search/reindex')
        .set('Authorization', `Bearer ${customerToken}`);

      expect(res.status).toBe(403);
    });

    it('POST /api/admin/search/reindex should reject vendor role with 403', async () => {
      const res = await request(app)
        .post('/api/admin/search/reindex')
        .set('Authorization', `Bearer ${vendorToken}`);

      expect(res.status).toBe(403);
    });

    it('POST /api/admin/search/reindex should succeed for Admin role', async () => {
      const res = await request(app)
        .post('/api/admin/search/reindex')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBeDefined();
      expect(res.body.totalActiveProducts).toBeGreaterThan(0);
    });

    it('POST /api/admin/reindex alias endpoint should also work for Admin', async () => {
      const res = await request(app)
        .post('/api/admin/reindex')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
