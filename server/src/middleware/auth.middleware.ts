import { Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { prisma, isDatabaseConnected } from '../config/db';
import { store } from '../utils/mockStore';
import { AuthenticatedRequest, UserRole } from '../types';

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      message: 'Authentication required. No Bearer token provided.',
    });
    return;
  }

  const token = authHeader.split(' ')[1];
  if (!token || token.trim() === '') {
    res.status(401).json({
      success: false,
      message: 'Authentication required. Empty token provided.',
    });
    return;
  }

  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (err: any) {
    if (err.name === 'TokenExpiredError') {
      res.status(401).json({
        success: false,
        message: 'Authentication token has expired.',
      });
      return;
    }
    res.status(401).json({
      success: false,
      message: 'Invalid or malformed authentication token.',
    });
    return;
  }
}

// Alias for requireAuth per specification
export const authenticate = requireAuth;

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: `Forbidden. Accessible only by roles: ${allowedRoles.join(', ')}. Your role: ${req.user.role}`,
      });
      return;
    }

    next();
  };
}

export async function requireApprovedVendor(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!req.user) {
    res.status(401).json({ success: false, message: 'Authentication required.' });
    return;
  }

  if (req.user.role !== 'VENDOR') {
    res.status(403).json({ success: false, message: 'Only vendors can perform this action.' });
    return;
  }

  // Fast path if already APPROVED in token
  if (req.user.vendorStatus === 'APPROVED') {
    next();
    return;
  }

  // Check live approval status from database or store
  let currentStatus: string = req.user.vendorStatus || 'PENDING';
  let vendorId = req.user.vendorId;

  if (isDatabaseConnected()) {
    const vendor = await prisma.vendor.findFirst({
      where: { OR: [{ id: vendorId || '' }, { userId: req.user.userId }] },
    });
    if (vendor) {
      currentStatus = vendor.approvalStatus;
      req.user.vendorId = vendor.id;
      req.user.vendorStatus = vendor.approvalStatus;
    }
  } else {
    const vendor = store.vendors.find(v => v.id === vendorId || v.userId === req.user?.userId);
    if (vendor) {
      currentStatus = vendor.approvalStatus;
      req.user.vendorId = vendor.id;
      req.user.vendorStatus = vendor.approvalStatus;
    }
  }

  if (currentStatus !== 'APPROVED') {
    res.status(403).json({
      success: false,
      message: `Your vendor account status is ${currentStatus}. You can only manage products and sales after admin approval.`,
    });
    return;
  }

  next();
}
