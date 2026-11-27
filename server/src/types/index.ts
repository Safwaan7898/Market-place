import { Request } from 'express';

export type UserRole = 'CUSTOMER' | 'VENDOR' | 'ADMIN';
export type VendorApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type OrderStatus = 'PLACED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface TokenPayload {
  userId: string;
  email: string;
  role: UserRole;
  vendorId?: string;
  vendorStatus?: VendorApprovalStatus;
}

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: any;
}
