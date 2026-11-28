import { prisma, isDatabaseConnected } from '../config/db';
import { store } from '../utils/mockStore';
import { elasticsearch } from '../config/elasticsearch';
import { AppError } from '../middleware/error.middleware';

export class AdminService {
  async getAnalytics() {
    if (isDatabaseConnected()) {
      const [
        totalCustomers,
        totalVendors,
        pendingVendors,
        totalProducts,
        totalOrders,
        commissions,
      ] = await Promise.all([
        prisma.user.count({ where: { role: 'CUSTOMER' } }),
        prisma.vendor.count(),
        prisma.vendor.count({ where: { approvalStatus: 'PENDING' } }),
        prisma.product.count(),
        prisma.order.count(),
        prisma.commission.findMany(),
      ]);

      let totalRevenue = 0;
      let totalCommission = 0;
      let totalVendorPayouts = 0;

      for (const c of commissions) {
        totalRevenue += c.saleAmount;
        totalCommission += c.commissionAmount;
        totalVendorPayouts += c.vendorPayout;
      }

      return {
        stats: {
          totalCustomers,
          totalVendors,
          pendingVendors,
          totalProducts,
          totalOrders,
          totalRevenue: Number(totalRevenue.toFixed(2)),
          totalCommission: Number(totalCommission.toFixed(2)),
          totalVendorPayouts: Number(totalVendorPayouts.toFixed(2)),
        },
      };
    }

    const totalCustomers = store.users.filter(u => u.role === 'CUSTOMER').length;
    const totalVendors = store.vendors.length;
    const pendingVendors = store.vendors.filter(v => v.approvalStatus === 'PENDING').length;
    const totalProducts = store.products.length;
    const totalOrders = store.orders.length;

    let totalRevenue = 0;
    let totalCommission = 0;
    let totalVendorPayouts = 0;

    for (const c of store.commissions) {
      totalRevenue += c.saleAmount;
      totalCommission += c.commissionAmount;
      totalVendorPayouts += c.vendorPayout;
    }

    return {
      stats: {
        totalCustomers,
        totalVendors,
        pendingVendors,
        totalProducts,
        totalOrders,
        totalRevenue: Number(totalRevenue.toFixed(2)),
        totalCommission: Number(totalCommission.toFixed(2)),
        totalVendorPayouts: Number(totalVendorPayouts.toFixed(2)),
      },
    };
  }

  async reindexProducts() {
    let productsToIndex: any[] = [];
    if (isDatabaseConnected()) {
      productsToIndex = await prisma.product.findMany({
        where: { isActive: true },
        include: {
          vendor: { select: { businessName: true } },
          category: { select: { name: true, slug: true } },
        },
      });
    } else {
      productsToIndex = store.products.filter(p => p.isActive);
    }

    let indexedCount = 0;
    if (elasticsearch.isConnected) {
      for (const prod of productsToIndex) {
        await elasticsearch.indexProduct(prod);
        indexedCount++;
      }
    }

    return {
      message: elasticsearch.isConnected
        ? `Successfully reindexed ${indexedCount} products in Elasticsearch`
        : `Elasticsearch offline. Verified ${productsToIndex.length} active products ready for indexing.`,
      count: indexedCount,
      totalActiveProducts: productsToIndex.length,
      elasticsearchConnected: elasticsearch.isConnected,
    };
  }

  async getAllVendors() {
    if (isDatabaseConnected()) {
      return await prisma.vendor.findMany({
        include: {
          user: { select: { id: true, name: true, email: true, isActive: true } },
          _count: { select: { products: true, orderItems: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    return store.vendors.map(v => {
      const user = store.users.find(u => u.id === v.userId);
      const productCount = store.products.filter(p => p.vendorId === v.id).length;
      return {
        ...v,
        user: { id: user?.id, name: user?.name, email: user?.email, isActive: user?.isActive },
        _count: { products: productCount },
      };
    });
  }

  async getVendorById(vendorId: string) {
    if (isDatabaseConnected()) {
      const vendor = await prisma.vendor.findUnique({
        where: { id: vendorId },
        include: {
          user: { select: { id: true, name: true, email: true, isActive: true, createdAt: true } },
          _count: { select: { products: true, orderItems: true } },
        },
      });
      if (!vendor) throw new AppError('Vendor not found', 404);
      return vendor;
    }

    const vendor = store.vendors.find(v => v.id === vendorId);
    if (!vendor) throw new AppError('Vendor not found', 404);
    const user = store.users.find(u => u.id === vendor.userId);
    const productCount = store.products.filter(p => p.vendorId === vendor.id).length;

    return {
      ...vendor,
      user: { id: user?.id, name: user?.name, email: user?.email, isActive: user?.isActive, createdAt: user?.createdAt },
      _count: { products: productCount },
    };
  }

  async updateVendorStatus(vendorId: string, status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED') {
    if (isDatabaseConnected()) {
      const existing = await prisma.vendor.findUnique({ where: { id: vendorId } });
      if (!existing) throw new AppError('Vendor not found', 404);

      if (status === 'REJECTED' && existing.approvalStatus === 'APPROVED') {
        throw new AppError('Cannot reject an already approved vendor. Use suspend instead.', 400);
      }
      if (status === 'SUSPENDED' && existing.approvalStatus !== 'APPROVED') {
        throw new AppError('Only approved vendors can be suspended.', 400);
      }

      return await prisma.vendor.update({
        where: { id: vendorId },
        data: { approvalStatus: status },
      });
    }

    const vendor = store.vendors.find(v => v.id === vendorId);
    if (!vendor) throw new AppError('Vendor not found', 404);

    if (status === 'REJECTED' && vendor.approvalStatus === 'APPROVED') {
      throw new AppError('Cannot reject an already approved vendor. Use suspend instead.', 400);
    }
    if (status === 'SUSPENDED' && vendor.approvalStatus !== 'APPROVED') {
      throw new AppError('Only approved vendors can be suspended.', 400);
    }

    vendor.approvalStatus = status;
    vendor.updatedAt = new Date();
    return vendor;
  }

  async approveVendor(vendorId: string) {
    return this.updateVendorStatus(vendorId, 'APPROVED');
  }

  async rejectVendor(vendorId: string) {
    return this.updateVendorStatus(vendorId, 'REJECTED');
  }

  async suspendVendor(vendorId: string) {
    return this.updateVendorStatus(vendorId, 'SUSPENDED');
  }

  async getAllUsers() {
    if (isDatabaseConnected()) {
      return await prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    return store.users.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt,
    }));
  }

  async toggleUserActive(userId: string) {
    if (isDatabaseConnected()) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) throw new AppError('User not found', 404);

      return await prisma.user.update({
        where: { id: userId },
        data: { isActive: !user.isActive },
        select: { id: true, name: true, email: true, role: true, isActive: true },
      });
    }

    const user = store.users.find(u => u.id === userId);
    if (!user) throw new AppError('User not found', 404);

    user.isActive = !user.isActive;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };
  }

  async getAllOrders() {
    if (isDatabaseConnected()) {
      return await prisma.order.findMany({
        include: {
          items: {
            include: {
              product: { select: { id: true, name: true, price: true } },
              vendor: { select: { id: true, businessName: true } },
            },
          },
          payment: true,
          customer: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    return store.orders;
  }

  async getAllPayments() {
    if (isDatabaseConnected()) {
      return await prisma.payment.findMany({
        include: {
          order: { select: { id: true, orderNumber: true, total: true, status: true, customerId: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    return store.payments;
  }
}

export const adminService = new AdminService();
