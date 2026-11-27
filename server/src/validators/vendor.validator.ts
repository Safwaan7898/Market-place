import { z } from 'zod';

export const vendorOnboardingSchema = z.object({
  businessName: z.string().min(2, 'Business name must be at least 2 characters'),
  businessDescription: z.string().min(5, 'Business description must be at least 5 characters').optional(),
  phone: z.string().min(6, 'Valid phone number is required').optional(),
  businessEmail: z.string().email('Valid business email is required').optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
});

export const vendorProfileUpdateSchema = vendorOnboardingSchema.partial();
