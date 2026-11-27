import { Request, Response, NextFunction } from 'express';
import { couponService } from '../services/coupon.service';
import { validateCouponSchema } from '../validators/order.validator';
import { AuthenticatedRequest } from '../types';

export class CouponController {
  async validate(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = validateCouponSchema.parse(req.body);
      const result = await couponService.validateCoupon(validated.code, validated.orderAmount);
      res.json({
        success: true,
        message: 'Coupon is valid and applied',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async getAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const coupons = await couponService.getAllCoupons();
      res.json({
        success: true,
        data: coupons,
      });
    } catch (err) {
      next(err);
    }
  }

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const coupon = await couponService.createCoupon(req.body);
      res.status(201).json({
        success: true,
        message: 'Coupon created successfully',
        data: coupon,
      });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await couponService.deleteCoupon(req.params.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}

export const couponController = new CouponController();
