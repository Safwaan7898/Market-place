import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Invalid email address'),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters')
      .regex(
        /^(?=.*[a-zA-Z])(?=.*[0-9!@#$%^&*])/,
        'Password must contain at least one letter and one number or special character'
      ),
    role: z
      .enum(['CUSTOMER', 'VENDOR'], {
        errorMap: () => ({ message: 'Role must be either CUSTOMER or VENDOR. Admin accounts cannot be self-registered.' }),
      })
      .default('CUSTOMER'),
    businessName: z.string().optional(),
    businessDescription: z.string().optional(),
    phone: z.string().optional(),
    address: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.role === 'VENDOR' && !data.businessName) {
        return false;
      }
      return true;
    },
    {
      message: 'Business name is required when registering as a vendor',
      path: ['businessName'],
    }
  );

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const vendorOnboardingSchema = z.object({
  businessName: z.string().min(2, 'Business name must be at least 2 characters'),
  businessDescription: z.string().optional(),
  phone: z.string().min(5, 'Valid phone number is required'),
  address: z.string().min(5, 'Valid address is required'),
});
