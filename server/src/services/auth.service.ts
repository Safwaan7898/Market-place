import bcrypt from 'bcryptjs';
import { prisma, isDatabaseConnected } from '../config/db';
import { store } from '../utils/mockStore';
import { signToken, signRefreshToken } from '../utils/jwt';
import { AppError } from '../middleware/error.middleware';
import { UserRole, VendorApprovalStatus } from '../types';

export class AuthService {
  async register(data: {
    name: string;
    email: string;
    password: string;
    role: 'CUSTOMER' | 'VENDOR';
    businessName?: string;
    businessDescription?: string;
    phone?: string;
    address?: string;
  }) {
    const emailNormalized = data.email.toLowerCase().trim();
    const passwordHash = await bcrypt.hash(data.password, 10);

    if (isDatabaseConnected()) {
      // PostgreSQL Prisma implementation
      const existing = await prisma.user.findUnique({ where: { email: emailNormalized } });
      if (existing) {
        throw new AppError('Email already registered', 409);
      }

      const user = await prisma.user.create({
        data: {
          name: data.name,
          email: emailNormalized,
          passwordHash,
          role: data.role as any,
          isActive: true,
        },
      });

      let vendor = null;
      if (data.role === 'VENDOR') {
        vendor = await prisma.vendor.create({
          data: {
            userId: user.id,
            businessName: data.businessName || `${data.name}'s Shop`,
            businessDescription: data.businessDescription,
            phone: data.phone,
            address: data.address,
            approvalStatus: 'PENDING',
            commissionRate: 10.0,
          },
        });
      }

      const token = signToken({
        userId: user.id,
        email: user.email,
        role: user.role as UserRole,
        vendorId: vendor?.id,
        vendorStatus: vendor?.approvalStatus as VendorApprovalStatus,
      });

      const refreshToken = signRefreshToken({
        userId: user.id,
        email: user.email,
        role: user.role as UserRole,
      });

      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          vendor: vendor ? {
            id: vendor.id,
            businessName: vendor.businessName,
            approvalStatus: vendor.approvalStatus,
            commissionRate: vendor.commissionRate,
          } : null,
        },
        token,
        refreshToken,
      };
    }

    // High performance in-memory repository implementation
    const existing = store.users.find(u => u.email === emailNormalized);
    if (existing) {
      throw new AppError('Email already registered', 409);
    }

    const newUser = {
      id: `user-${Date.now()}`,
      name: data.name,
      email: emailNormalized,
      passwordHash,
      role: data.role,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    store.users.push(newUser);

    let newVendor = null;
    if (data.role === 'VENDOR') {
      newVendor = {
        id: `vendor-${Date.now()}`,
        userId: newUser.id,
        businessName: data.businessName || `${data.name}'s Shop`,
        businessDescription: data.businessDescription,
        phone: data.phone,
        address: data.address,
        approvalStatus: 'PENDING' as const,
        commissionRate: 10.0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      store.vendors.push(newVendor);
    }

    const token = signToken({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role,
      vendorId: newVendor?.id,
      vendorStatus: newVendor?.approvalStatus,
    });

    const refreshToken = signRefreshToken({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role,
    });

    return {
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        vendor: newVendor ? {
          id: newVendor.id,
          businessName: newVendor.businessName,
          approvalStatus: newVendor.approvalStatus,
          commissionRate: newVendor.commissionRate,
        } : null,
      },
      token,
      refreshToken,
    };
  }

  async login(data: { email: string; password: string }) {
    const emailNormalized = data.email.toLowerCase().trim();

    if (isDatabaseConnected()) {
      const user = await prisma.user.findUnique({
        where: { email: emailNormalized },
        include: { vendor: true },
      });

      if (!user || !user.isActive) {
        throw new AppError('Invalid email or password', 401);
      }

      const match = await bcrypt.compare(data.password, user.passwordHash);
      if (!match) {
        throw new AppError('Invalid email or password', 401);
      }

      const token = signToken({
        userId: user.id,
        email: user.email,
        role: user.role as UserRole,
        vendorId: user.vendor?.id,
        vendorStatus: user.vendor?.approvalStatus as VendorApprovalStatus,
      });

      const refreshToken = signRefreshToken({
        userId: user.id,
        email: user.email,
        role: user.role as UserRole,
      });

      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          vendor: user.vendor ? {
            id: user.vendor.id,
            businessName: user.vendor.businessName,
            approvalStatus: user.vendor.approvalStatus,
            commissionRate: user.vendor.commissionRate,
          } : null,
        },
        token,
        refreshToken,
      };
    }

    const user = store.users.find(u => u.email === emailNormalized);
    if (!user || !user.isActive) {
      throw new AppError('Invalid email or password', 401);
    }

    const match = await bcrypt.compare(data.password, user.passwordHash);
    if (!match) {
      throw new AppError('Invalid email or password', 401);
    }

    const vendor = store.vendors.find(v => v.userId === user.id);

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      vendorId: vendor?.id,
      vendorStatus: vendor?.approvalStatus,
    });

    const refreshToken = signRefreshToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        vendor: vendor ? {
          id: vendor.id,
          businessName: vendor.businessName,
          approvalStatus: vendor.approvalStatus,
          commissionRate: vendor.commissionRate,
        } : null,
      },
      token,
      refreshToken,
    };
  }

  async getMe(userId: string) {
    if (isDatabaseConnected()) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { vendor: true },
      });
      if (!user) throw new AppError('User session expired or user not found', 401);

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        vendor: user.vendor ? {
          id: user.vendor.id,
          businessName: user.vendor.businessName,
          businessDescription: user.vendor.businessDescription,
          phone: user.vendor.phone,
          address: user.vendor.address,
          approvalStatus: user.vendor.approvalStatus,
          commissionRate: user.vendor.commissionRate,
        } : null,
      };
    }

    const user = store.users.find(u => u.id === userId);
    if (!user) throw new AppError('User session expired or user not found', 401);

    const vendor = store.vendors.find(v => v.userId === user.id);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      vendor: vendor ? {
        id: vendor.id,
        businessName: vendor.businessName,
        businessDescription: vendor.businessDescription,
        phone: vendor.phone,
        address: vendor.address,
        approvalStatus: vendor.approvalStatus,
        commissionRate: vendor.commissionRate,
      } : null,
    };
  }
}

export const authService = new AuthService();
