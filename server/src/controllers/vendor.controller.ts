import { Response, NextFunction } from 'express';
import { vendorService } from '../services/vendor.service';
import { vendorOnboardingSchema, vendorProfileUpdateSchema } from '../validators/vendor.validator';
import { AuthenticatedRequest } from '../types';

export class VendorController {
  async onboard(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = vendorOnboardingSchema.parse(req.body);
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Authentication required' });
        return;
      }

      const result = await vendorService.onboardVendor(userId, validated);
      res.status(201).json({
        success: true,
        message: 'Vendor onboarding submitted successfully. Status is PENDING admin approval.',
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async getProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Authentication required' });
        return;
      }

      const profile = await vendorService.getVendorProfile(userId);
      res.json({
        success: true,
        data: profile,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = vendorProfileUpdateSchema.parse(req.body);
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Authentication required' });
        return;
      }

      const updated = await vendorService.updateVendorProfile(userId, validated);
      res.json({
        success: true,
        message: 'Vendor profile updated successfully',
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const vendorController = new VendorController();
