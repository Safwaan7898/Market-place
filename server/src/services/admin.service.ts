import { prisma, isDatabaseConnected } from '../config/db';
import { store } from '../utils/mockStore';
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

  async updateVendorStatus(vendorId: string, status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED') {
    if (isDatabaseConnected()) {
      return await prisma.vendor.update({
        where: { id: vendorId },
        data: { approvalStatus: status },
      });
    }

    const vendor = store.vendors.find(v => v.id === vendorId);
    if (!vendor) throw new AppError('Vendor not found', 404);

    vendor.approvalStatus = status;
    vendor.updatedAt = new Date();
    return vendor;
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
}

export const adminService = new AdminService();
