import { prisma, isDatabaseConnected } from '../config/db';
import { store } from '../utils/mockStore';

export class CommissionService {
  async getVendorEarnings(vendorId: string) {
    if (isDatabaseConnected()) {
      const commissions = await prisma.commission.findMany({
        where: { vendorId },
        include: {
          order: { select: { orderNumber: true, createdAt: true, status: true } },
          orderItem: { select: { quantity: true, unitPrice: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      let grossSales = 0;
      let totalCommission = 0;
      let netEarnings = 0;

      for (const c of commissions) {
        grossSales += c.saleAmount;
        totalCommission += c.commissionAmount;
        netEarnings += c.vendorPayout;
      }

      return {
        vendorId,
        grossSales: Number(grossSales.toFixed(2)),
        totalCommission: Number(totalCommission.toFixed(2)),
        netEarnings: Number(netEarnings.toFixed(2)),
        totalOrders: commissions.length,
        records: commissions,
      };
    }

    const records = store.commissions.filter(c => c.vendorId === vendorId);
    let grossSales = 0;
    let totalCommission = 0;
    let netEarnings = 0;

    for (const c of records) {
      grossSales += c.saleAmount;
      totalCommission += c.commissionAmount;
      netEarnings += c.vendorPayout;
    }

    return {
      vendorId,
      grossSales: Number(grossSales.toFixed(2)),
      totalCommission: Number(totalCommission.toFixed(2)),
      netEarnings: Number(netEarnings.toFixed(2)),
      totalOrders: records.length,
      records,
    };
  }

  async getAllCommissions() {
    if (isDatabaseConnected()) {
      const commissions = await prisma.commission.findMany({
        include: {
          vendor: { select: { id: true, businessName: true, commissionRate: true } },
          order: { select: { id: true, orderNumber: true, createdAt: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      let totalMarketplaceRevenue = 0;
      let totalCommissionEarned = 0;
      let totalVendorPayouts = 0;

      for (const c of commissions) {
        totalMarketplaceRevenue += c.saleAmount;
        totalCommissionEarned += c.commissionAmount;
        totalVendorPayouts += c.vendorPayout;
      }

      return {
        totalMarketplaceRevenue: Number(totalMarketplaceRevenue.toFixed(2)),
        totalCommissionEarned: Number(totalCommissionEarned.toFixed(2)),
        totalVendorPayouts: Number(totalVendorPayouts.toFixed(2)),
        totalTransactions: commissions.length,
        commissions,
      };
    }

    let totalMarketplaceRevenue = 0;
    let totalCommissionEarned = 0;
    let totalVendorPayouts = 0;

    for (const c of store.commissions) {
      totalMarketplaceRevenue += c.saleAmount;
      totalCommissionEarned += c.commissionAmount;
      totalVendorPayouts += c.vendorPayout;
    }

    return {
      totalMarketplaceRevenue: Number(totalMarketplaceRevenue.toFixed(2)),
      totalCommissionEarned: Number(totalCommissionEarned.toFixed(2)),
      totalVendorPayouts: Number(totalVendorPayouts.toFixed(2)),
      totalTransactions: store.commissions.length,
      commissions: store.commissions,
    };
  }
}

export const commissionService = new CommissionService();
