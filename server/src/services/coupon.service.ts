import { prisma, isDatabaseConnected } from '../config/db';
import { store, CouponEntity } from '../utils/mockStore';
import { AppError } from '../middleware/error.middleware';

export class CouponService {
  async validateCoupon(code: string, orderAmount: number) {
    const codeClean = code.toUpperCase().trim();
    let coupon: CouponEntity | null = null;

    if (isDatabaseConnected()) {
      const dbCoupon = await prisma.coupon.findUnique({ where: { code: codeClean } });
      if (dbCoupon) {
        coupon = dbCoupon as any;
      }
    } else {
      coupon = store.coupons.find(c => c.code === codeClean) || null;
    }

    if (!coupon || !coupon.isActive) {
      throw new AppError('Invalid or inactive coupon code', 400);
    }

    const now = new Date();
    if (now < new Date(coupon.startDate) || now > new Date(coupon.expiryDate)) {
      throw new AppError('Coupon has expired or is not yet valid', 400);
    }

    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      throw new AppError('Coupon usage limit has been reached', 400);
    }

    if (orderAmount < coupon.minimumOrderAmount) {
      throw new AppError(
        `Order total must be at least ₹${coupon.minimumOrderAmount} to apply this coupon`,
        400
      );
    }

    // Calculate discount securely on backend
    let discount = 0;
    if (coupon.discountType === 'PERCENTAGE') {
      discount = (orderAmount * coupon.discountValue) / 100;
      if (coupon.maximumDiscount && discount > coupon.maximumDiscount) {
        discount = coupon.maximumDiscount;
      }
    } else {
      discount = coupon.discountValue;
    }

    // Cannot exceed order amount
    discount = Math.min(discount, orderAmount);

    return {
      isValid: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountAmount: Number(discount.toFixed(2)),
      finalAmount: Number((orderAmount - discount).toFixed(2)),
    };
  }

  async getAllCoupons() {
    if (isDatabaseConnected()) {
      return await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    }
    return store.coupons;
  }

  async createCoupon(data: any) {
    const code = data.code.toUpperCase().trim();

    if (isDatabaseConnected()) {
      const existing = await prisma.coupon.findUnique({ where: { code } });
      if (existing) throw new AppError('Coupon code already exists', 409);

      return await prisma.coupon.create({
        data: {
          code,
          discountType: data.discountType,
          discountValue: data.discountValue,
          minimumOrderAmount: data.minimumOrderAmount || 0,
          maximumDiscount: data.maximumDiscount || null,
          startDate: new Date(data.startDate || Date.now()),
          expiryDate: new Date(data.expiryDate),
          usageLimit: data.usageLimit || null,
          isActive: true,
        },
      });
    }

    const existing = store.coupons.find(c => c.code === code);
    if (existing) throw new AppError('Coupon code already exists', 409);

    const newCoupon: CouponEntity = {
      id: `coupon-${Date.now()}`,
      code,
      discountType: data.discountType,
      discountValue: data.discountValue,
      minimumOrderAmount: data.minimumOrderAmount || 0,
      maximumDiscount: data.maximumDiscount || null,
      startDate: new Date(data.startDate || Date.now()),
      expiryDate: new Date(data.expiryDate),
      usageLimit: data.usageLimit || null,
      usedCount: 0,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    store.coupons.push(newCoupon);
    return newCoupon;
  }

  async deleteCoupon(idOrCode: string) {
    if (isDatabaseConnected()) {
      const existing = await prisma.coupon.findFirst({
        where: { OR: [{ id: idOrCode }, { code: idOrCode }] },
      });
      if (!existing) throw new AppError('Coupon not found', 404);
      await prisma.coupon.delete({ where: { id: existing.id } });
      return { success: true, message: 'Coupon deleted successfully' };
    }

    const index = store.coupons.findIndex(c => c.id === idOrCode || c.code === idOrCode);
    if (index === -1) throw new AppError('Coupon not found', 404);
    store.coupons.splice(index, 1);
    return { success: true, message: 'Coupon deleted successfully' };
  }
}

export const couponService = new CouponService();
