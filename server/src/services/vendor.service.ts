import { prisma, isDatabaseConnected } from '../config/db';
import { store, VendorEntity } from '../utils/mockStore';
import { AppError } from '../middleware/error.middleware';

export class VendorService {
  async onboardVendor(
    userId: string,
    data: {
      businessName: string;
      businessDescription?: string;
      phone?: string;
      businessEmail?: string;
      address?: string;
      city?: string;
      state?: string;
      pincode?: string;
    }
  ) {
    if (isDatabaseConnected()) {
      const existing = await prisma.vendor.findUnique({ where: { userId } });
      if (existing) {
        const updated = await prisma.vendor.update({
          where: { userId },
          data: {
            businessName: data.businessName,
            businessDescription: data.businessDescription || null,
            phone: data.phone || null,
            businessEmail: data.businessEmail || null,
            address: data.address || null,
            city: data.city || null,
            state: data.state || null,
            pincode: data.pincode || null,
            // Keep existing approval status if already approved, otherwise PENDING
            approvalStatus: existing.approvalStatus === 'APPROVED' ? 'APPROVED' : 'PENDING',
          },
          include: {
            user: { select: { id: true, name: true, email: true, role: true } },
          },
        });
        return updated;
      }

      const created = await prisma.vendor.create({
        data: {
          userId,
          businessName: data.businessName,
          businessDescription: data.businessDescription || null,
          phone: data.phone || null,
          businessEmail: data.businessEmail || null,
          address: data.address || null,
          city: data.city || null,
          state: data.state || null,
          pincode: data.pincode || null,
          approvalStatus: 'PENDING',
          commissionRate: 10.0,
        },
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      });
      return created;
    }

    // Mock store fallback
    const index = store.vendors.findIndex(v => v.userId === userId);
    const user = store.users.find(u => u.id === userId);

    if (index !== -1) {
      const existing = store.vendors[index];
      const updated: VendorEntity = {
        ...existing,
        businessName: data.businessName,
        businessDescription: data.businessDescription || existing.businessDescription,
        phone: data.phone || existing.phone,
        businessEmail: data.businessEmail || existing.businessEmail,
        address: data.address || existing.address,
        city: data.city || existing.city,
        state: data.state || existing.state,
        pincode: data.pincode || existing.pincode,
        approvalStatus: existing.approvalStatus === 'APPROVED' ? 'APPROVED' : 'PENDING',
        updatedAt: new Date(),
        user,
      };
      store.vendors[index] = updated;
      return updated;
    }

    const newVendor: VendorEntity = {
      id: `vendor-${Date.now()}`,
      userId,
      businessName: data.businessName,
      businessDescription: data.businessDescription || null,
      phone: data.phone || null,
      businessEmail: data.businessEmail || null,
      address: data.address || null,
      city: data.city || null,
      state: data.state || null,
      pincode: data.pincode || null,
      approvalStatus: 'PENDING',
      commissionRate: 10.0,
      createdAt: new Date(),
      updatedAt: new Date(),
      user,
    };
    store.vendors.push(newVendor);
    return newVendor;
  }

  async getVendorProfile(userId: string) {
    if (isDatabaseConnected()) {
      const vendor = await prisma.vendor.findUnique({
        where: { userId },
        include: {
          user: { select: { id: true, name: true, email: true, role: true, createdAt: true } },
          _count: { select: { products: true, orderItems: true } },
        },
      });
      if (!vendor) {
        throw new AppError('Vendor profile not found', 404);
      }
      return vendor;
    }

    const vendor = store.vendors.find(v => v.userId === userId);
    if (!vendor) {
      throw new AppError('Vendor profile not found', 404);
    }
    const user = store.users.find(u => u.id === userId);
    const productCount = store.products.filter(p => p.vendorId === vendor.id).length;

    return {
      ...vendor,
      user,
      _count: { products: productCount, orderItems: 0 },
    };
  }

  async updateVendorProfile(
    userId: string,
    data: {
      businessName?: string;
      businessDescription?: string;
      phone?: string;
      businessEmail?: string;
      address?: string;
      city?: string;
      state?: string;
      pincode?: string;
    }
  ) {
    if (isDatabaseConnected()) {
      const existing = await prisma.vendor.findUnique({ where: { userId } });
      if (!existing) {
        throw new AppError('Vendor profile not found', 404);
      }

      const updated = await prisma.vendor.update({
        where: { userId },
        data: {
          ...(data.businessName ? { businessName: data.businessName } : {}),
          ...(data.businessDescription !== undefined ? { businessDescription: data.businessDescription } : {}),
          ...(data.phone !== undefined ? { phone: data.phone } : {}),
          ...(data.businessEmail !== undefined ? { businessEmail: data.businessEmail } : {}),
          ...(data.address !== undefined ? { address: data.address } : {}),
          ...(data.city !== undefined ? { city: data.city } : {}),
          ...(data.state !== undefined ? { state: data.state } : {}),
          ...(data.pincode !== undefined ? { pincode: data.pincode } : {}),
        },
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      });
      return updated;
    }

    const index = store.vendors.findIndex(v => v.userId === userId);
    if (index === -1) {
      throw new AppError('Vendor profile not found', 404);
    }

    const existing = store.vendors[index];
    const user = store.users.find(u => u.id === userId);

    const updated: VendorEntity = {
      ...existing,
      ...(data.businessName ? { businessName: data.businessName } : {}),
      ...(data.businessDescription !== undefined ? { businessDescription: data.businessDescription } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.businessEmail !== undefined ? { businessEmail: data.businessEmail } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.city !== undefined ? { city: data.city } : {}),
      ...(data.state !== undefined ? { state: data.state } : {}),
      ...(data.pincode !== undefined ? { pincode: data.pincode } : {}),
      updatedAt: new Date(),
      user,
    };
    store.vendors[index] = updated;
    return updated;
  }
}

export const vendorService = new VendorService();
