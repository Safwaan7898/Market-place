export type Role = 'CUSTOMER' | 'VENDOR' | 'ADMIN';
export type VendorStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type OrderStatus = 'PLACED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  vendor?: VendorProfile | null;
}

export interface VendorProfile {
  id: string;
  businessName: string;
  businessDescription?: string | null;
  phone?: string | null;
  businessEmail?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  approvalStatus: VendorStatus;
  commissionRate: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  isActive?: boolean;
  _count?: { products: number };
}

export interface ProductImage {
  id: string;
  url: string;
  key?: string | null;
  altText?: string | null;
  isPrimary: boolean;
}

export interface Product {
  id: string;
  vendorId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compareAtPrice?: number | null;
  stock: number;
  brand: string;
  rating: number;
  reviewCount: number;
  isActive: boolean;
  images: ProductImage[];
  vendor?: {
    id: string;
    businessName: string;
    approvalStatus: VendorStatus;
    commissionRate?: number;
  };
  category?: {
    id: string;
    name: string;
    slug: string;
  };
  reviews?: Review[];
  createdAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  quantity: number;
  product?: Product;
}

export interface CartResponse {
  items: CartItem[];
  subtotal: number;
  totalItems: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName?: string;
  vendorId: string;
  vendorName?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  status: OrderStatus;
  product?: Product;
}

export interface ShippingAddress {
  name: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName?: string;
  customerEmail?: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  couponCode?: string | null;
  shippingAddress: ShippingAddress | string;
  items: OrderItem[];
  payment?: {
    id: string;
    amount: number;
    gateway: string;
    status: PaymentStatus;
    gatewayOrderId?: string;
    gatewayPaymentId?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  customerId: string;
  customerName?: string;
  orderId: string;
  rating: number;
  comment: string;
  createdAt: string;
  customer?: { id: string; name: string };
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minimumOrderAmount: number;
  maximumDiscount?: number | null;
  expiryDate: string;
  usageLimit?: number | null;
  usedCount: number;
  isActive: boolean;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data: T;
  errors?: any;
}
