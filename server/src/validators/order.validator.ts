import { z } from 'zod';

export const checkoutSchema = z.object({
  couponCode: z.string().optional().nullable(),
  shippingAddress: z.object({
    name: z.string().min(2, 'Full name is required'),
    street: z.string().min(3, 'Street address is required'),
    city: z.string().min(2, 'City is required'),
    state: z.string().min(2, 'State / Province is required'),
    postalCode: z.string().min(3, 'Postal code is required'),
    country: z.string().min(2, 'Country is required'),
    phone: z.string().min(5, 'Phone number is required'),
  }),
  paymentGateway: z.enum(['RAZORPAY', 'STRIPE', 'MOCK_TEST']).default('RAZORPAY'),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['PLACED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED']),
});

export const validateCouponSchema = z.object({
  code: z.string().min(1, 'Coupon code is required'),
  orderAmount: z.number().positive('Order amount must be positive'),
});
