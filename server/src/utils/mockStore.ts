import {
  SEED_USERS,
  SEED_VENDORS,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_COUPONS,
  SEED_REVIEWS,
} from './seedData';

export interface UserEntity {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'CUSTOMER' | 'VENDOR' | 'ADMIN';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface VendorEntity {
  id: string;
  userId: string;
  businessName: string;
  businessDescription?: string | null;
  phone?: string | null;
  businessEmail?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  commissionRate: number;
  createdAt: Date;
  updatedAt: Date;
  user?: UserEntity;
}

export interface CategoryEntity {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
  parentId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductEntity {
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
  createdAt: Date;
  updatedAt: Date;
  images: { id: string; url: string; key?: string; altText?: string; isPrimary: boolean }[];
  vendor?: VendorEntity;
  category?: CategoryEntity;
}

export interface CartItemEntity {
  id: string;
  productId: string;
  quantity: number;
  product?: ProductEntity;
}

export interface OrderItemEntity {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  vendorId: string;
  vendorName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  status: 'PLACED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
}

export interface OrderEntity {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  status: 'PLACED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  couponCode?: string | null;
  shippingAddress: any;
  items: OrderItemEntity[];
  createdAt: Date;
  updatedAt: Date;
}

export interface PaymentEntity {
  id: string;
  orderId: string;
  amount: number;
  gateway: string;
  gatewayOrderId?: string | null;
  gatewayPaymentId?: string | null;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  createdAt: Date;
}

export interface CommissionEntity {
  id: string;
  orderId: string;
  orderItemId: string;
  vendorId: string;
  vendorName: string;
  saleAmount: number;
  commissionRate: number;
  commissionAmount: number;
  vendorPayout: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED';
  createdAt: Date;
}

export interface ReviewEntity {
  id: string;
  productId: string;
  customerId: string;
  customerName: string;
  orderId: string;
  rating: number;
  comment: string;
  createdAt: Date;
}

export interface CouponEntity {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minimumOrderAmount: number;
  maximumDiscount?: number | null;
  startDate: Date;
  expiryDate: Date;
  usageLimit?: number | null;
  usedCount: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface InvoiceEntity {
  id: string;
  invoiceNumber: string;
  orderId: string;
  pdfUrl?: string | null;
  issuedAt: Date;
}

class MarketplaceStore {
  public users: UserEntity[] = [];
  public vendors: VendorEntity[] = [];
  public categories: CategoryEntity[] = [];
  public products: ProductEntity[] = [];
  public carts: Map<string, CartItemEntity[]> = new Map();
  public orders: OrderEntity[] = [];
  public payments: PaymentEntity[] = [];
  public commissions: CommissionEntity[] = [];
  public reviews: ReviewEntity[] = [];
  public coupons: CouponEntity[] = [];
  public invoices: InvoiceEntity[] = [];

  constructor() {
    this.reset();
  }

  public reset() {
    this.users = SEED_USERS.map(u => ({ ...u, createdAt: new Date(), updatedAt: new Date() }));
    this.vendors = SEED_VENDORS.map(v => ({ ...v, createdAt: new Date(), updatedAt: new Date() }));
    this.categories = SEED_CATEGORIES.map(c => ({ ...c, createdAt: new Date(), updatedAt: new Date() }));
    this.coupons = SEED_COUPONS.map(c => ({ ...c, createdAt: new Date(), updatedAt: new Date() }));

    this.products = SEED_PRODUCTS.map(p => {
      const vendor = this.vendors.find(v => v.id === p.vendorId);
      const category = this.categories.find(c => c.id === p.categoryId);
      return {
        ...p,
        createdAt: new Date(),
        updatedAt: new Date(),
        images: p.images.map((img, i) => ({
          id: `img-${p.id}-${i}`,
          url: img,
          isPrimary: i === 0,
        })),
        vendor,
        category,
      };
    });

    this.reviews = SEED_REVIEWS.map(r => ({
      ...r,
      customerName: this.users.find(u => u.id === r.customerId)?.name || 'Verified Buyer',
    }));

    // Seed an initial demo order so vendor & admin dashboards have real sales numbers immediately!
    const demoOrderItems: OrderItemEntity[] = [
      {
        id: 'item-demo-1',
        orderId: 'order-demo-1',
        productId: 'prod-macbook-pro',
        productName: 'AeroBook Pro 16" M3 Max Ultra Thin Laptop',
        vendorId: 'vendor-techhub',
        vendorName: 'TechHub Electronics',
        quantity: 1,
        unitPrice: 249999,
        totalPrice: 249999,
        status: 'DELIVERED',
      },
      {
        id: 'item-demo-2',
        orderId: 'order-demo-1',
        productId: 'prod-linen-jacket',
        productName: 'Artisan Tailored Italian Linen Blazer',
        vendorId: 'vendor-style',
        vendorName: 'Urban Threads & Style',
        quantity: 1,
        unitPrice: 12499,
        totalPrice: 12499,
        status: 'DELIVERED',
      },
    ];

    const demoOrder: OrderEntity = {
      id: 'order-demo-1',
      orderNumber: 'ORD-2024-9981',
      customerId: 'user-cust-1',
      customerName: 'John Doe',
      customerEmail: 'customer@marketplace.com',
      status: 'DELIVERED',
      subtotal: 262498,
      discount: 2000,
      shipping: 0,
      tax: 26049.8,
      total: 286547.8,
      couponCode: 'WELCOME10',
      shippingAddress: {
        name: 'John Doe',
        street: '742 Evergreen Terrace',
        city: 'Springfield',
        state: 'OR',
        postalCode: '97477',
        country: 'United States',
        phone: '+1 555-438-9281',
      },
      items: demoOrderItems,
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
    };

    this.orders = [demoOrder];

    this.payments = [
      {
        id: 'pay-demo-1',
        orderId: 'order-demo-1',
        amount: 286547.8,
        gateway: 'RAZORPAY',
        gatewayOrderId: 'order_rzp_demo_1',
        gatewayPaymentId: 'pay_rzp_demo_1',
        status: 'PAID',
        createdAt: demoOrder.createdAt,
      },
    ];

    // Commission: Item 1 (TechHub, 10% rate)
    const comm1Amount = 249999 * 0.10;
    // Commission: Item 2 (Style, 12% rate)
    const comm2Amount = 12499 * 0.12;

    this.commissions = [
      {
        id: 'comm-demo-1',
        orderId: 'order-demo-1',
        orderItemId: 'item-demo-1',
        vendorId: 'vendor-techhub',
        vendorName: 'TechHub Electronics',
        saleAmount: 249999,
        commissionRate: 10.0,
        commissionAmount: comm1Amount,
        vendorPayout: 249999 - comm1Amount,
        status: 'PAID',
        createdAt: demoOrder.createdAt,
      },
      {
        id: 'comm-demo-2',
        orderId: 'order-demo-1',
        orderItemId: 'item-demo-2',
        vendorId: 'vendor-style',
        vendorName: 'Urban Threads & Style',
        saleAmount: 12499,
        commissionRate: 12.0,
        commissionAmount: comm2Amount,
        vendorPayout: 12499 - comm2Amount,
        status: 'PAID',
        createdAt: demoOrder.createdAt,
      },
    ];

    this.invoices = [
      {
        id: 'inv-demo-1',
        invoiceNumber: 'INV-2024-0001',
        orderId: 'order-demo-1',
        pdfUrl: `/api/orders/${demoOrder.id}/invoice`,
        issuedAt: demoOrder.createdAt,
      },
    ];
  }
}

export const store = new MarketplaceStore();
