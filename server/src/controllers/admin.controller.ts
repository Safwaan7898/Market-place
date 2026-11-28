import { Response, NextFunction } from 'express';
import { adminService } from '../services/admin.service';
import { commissionService } from '../services/commission.service';
import { AuthenticatedRequest } from '../types';

export class AdminController {
  async getAnalytics(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const analytics = await adminService.getAnalytics();
      res.json({
        success: true,
        data: analytics,
      });
    } catch (err) {
      next(err);
    }
  }

  async getVendors(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const vendors = await adminService.getAllVendors();
      res.json({
        success: true,
        data: vendors,
      });
    } catch (err) {
      next(err);
    }
  }

  async getVendorById(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const vendor = await adminService.getVendorById(req.params.id);
      res.json({
        success: true,
        data: vendor,
      });
    } catch (err) {
      next(err);
    }
  }

  async approveVendor(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await adminService.approveVendor(req.params.id);
      res.json({
        success: true,
        message: 'Vendor approved successfully',
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async rejectVendor(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await adminService.rejectVendor(req.params.id);
      res.json({
        success: true,
        message: 'Vendor rejected',
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async suspendVendor(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await adminService.suspendVendor(req.params.id);
      res.json({
        success: true,
        message: 'Vendor suspended',
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateVendorStatus(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { status } = req.body;
      if (!['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].includes(status)) {
        res.status(400).json({ success: false, message: 'Invalid vendor approval status' });
        return;
      }

      const updated = await adminService.updateVendorStatus(req.params.id, status);
      res.json({
        success: true,
        message: `Vendor status updated to ${status}`,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async getUsers(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const users = await adminService.getAllUsers();
      res.json({
        success: true,
        data: users,
      });
    } catch (err) {
      next(err);
    }
  }

  async toggleUserActive(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await adminService.toggleUserActive(req.params.id);
      res.json({
        success: true,
        message: `User ${updated.isActive ? 'activated' : 'deactivated'}`,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async getCommissions(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const commissions = await commissionService.getAllCommissions();
      res.json({
        success: true,
        data: commissions,
      });
    } catch (err) {
      next(err);
    }
  }

  async reindexProducts(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await adminService.reindexProducts();
      res.json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }

  async getAllOrders(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orders = await adminService.getAllOrders();
      res.json({
        success: true,
        data: orders,
      });
    } catch (err) {
      next(err);
    }
  }

  async getAllPayments(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const payments = await adminService.getAllPayments();
      res.json({
        success: true,
        data: payments,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const adminController = new AdminController();
