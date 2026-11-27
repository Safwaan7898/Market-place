import { prisma, isDatabaseConnected } from '../config/db';
import { store, OrderEntity, OrderItemEntity, CommissionEntity } from '../utils/mockStore';
import { cartService } from './cart.service';
import { couponService } from './coupon.service';
import { AppError } from '../middleware/error.middleware';
import { OrderStatus } from '../types';

export class OrderService {
  private allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
    PLACED: ['PACKED', 'CANCELLED'],
    PACKED: ['SHIPPED', 'CANCELLED'],
    SHIPPED: ['DELIVERED'],
    DELIVERED: ['REFUNDED'],
    CANCELLED: ['REFUNDED'],
    REFUNDED: [],
  };

  private generateOrderNumber(): string {
    const year = new Date().getFullYear();
    const random = Math.floor(100000 + Math.random() * 900000);
    return `ORD-${year}-${random}`;
  }

  async checkout(userId: string, data: {
    couponCode?: string | null;
    shippingAddress: any;
    paymentGateway: 'RAZORPAY' | 'STRIPE' | 'MOCK_TEST';
  }) {
    // 1. Fetch current cart
    const cart = await cartService.getCart(userId);
    if (!cart.items || cart.items.length === 0) {
      throw new AppError('Cannot checkout an empty cart', 400);
    }

    // 2. Validate all products and stock on backend
    let subtotal = 0;
    const itemsToOrder: Array<{
      productId: string;
      productName: string;
      vendorId: string;
      vendorName: string;
      commissionRate: number;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }> = [];

    for (const item of cart.items) {
      let product: any = null;
      let vendor: any = null;

      if (isDatabaseConnected()) {
        product = await prisma.product.findUnique({
          where: { id: item.productId },
          include: { vendor: true },
        });
        vendor = product?.vendor;
      } else {
        product = store.products.find(p => p.id === item.productId);
        vendor = product?.vendor || store.vendors.find(v => v.id === product?.vendorId);
      }

      if (!product || !product.isActive) {
        throw new AppError(`Product "${item.product?.name || item.productId}" is no longer available`, 400);
      }

      if (product.stock < item.quantity) {
        throw new AppError(
          `Insufficient stock for "${product.name}". Available: ${product.stock}, requested: ${item.quantity}`,
          400
        );
      }

      if (!vendor || vendor.approvalStatus !== 'APPROVED') {
        throw new AppError(`Vendor for product "${product.name}" is not approved to sell`, 400);
      }

      const itemTotal = product.price * item.quantity;
      subtotal += itemTotal;

      itemsToOrder.push({
        productId: product.id,
        productName: product.name,
        vendorId: vendor.id,
        vendorName: vendor.businessName,
        commissionRate: vendor.commissionRate || 10.0,
        quantity: item.quantity,
        unitPrice: product.price,
        totalPrice: itemTotal,
      });
    }

    // 3. Validate coupon if provided
    let discount = 0;
    let couponRecord: any = null;
    if (data.couponCode) {
      try {
        const couponResult = await couponService.validateCoupon(data.couponCode, subtotal);
        discount = couponResult.discountAmount;
        couponRecord = couponResult;
      } catch (err: any) {
        throw new AppError(`Coupon error: ${err.message}`, 400);
      }
    }

    // 4. Calculate Tax (10% GST/VAT) & Shipping (free over ₹2000, else ₹150)
    const taxableAmount = Math.max(0, subtotal - discount);
    const tax = Number((taxableAmount * 0.10).toFixed(2));
    const shipping = taxableAmount > 2000 ? 0 : 150;
    const finalTotal = Number((taxableAmount + tax + shipping).toFixed(2));

    const orderNumber = this.generateOrderNumber();
    const orderId = `order-${Date.now()}`;

    // 5. Decrement inventory safely & record commission records
    if (isDatabaseConnected()) {
      // Find customer
      const customer = await prisma.user.findUnique({ where: { id: userId } });
      if (!customer) throw new AppError('Customer not found', 404);

      // Prisma Transaction to ensure atomic order creation & inventory deduction
      const createdOrder = await prisma.$transaction(async (tx) => {
        // Decrement stock
        for (const item of itemsToOrder) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          });
        }

        // Create Order
        const newOrder = await tx.order.create({
          data: {
            id: orderId,
            orderNumber,
            customerId: userId,
            status: 'PLACED',
            subtotal,
            discount,
            shipping,
            tax,
            total: finalTotal,
            shippingAddress: JSON.stringify(data.shippingAddress),
            items: {
              create: itemsToOrder.map(item => ({
                productId: item.productId,
                vendorId: item.vendorId,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                totalPrice: item.totalPrice,
                status: 'PLACED',
              })),
            },
            payment: {
              create: {
                amount: finalTotal,
                gateway: data.paymentGateway,
                status: 'PENDING',
              },
            },
          },
          include: {
            items: true,
            payment: true,
          },
        });

        // Create Commissions for each vendor item
        for (const item of newOrder.items) {
          const matched = itemsToOrder.find(i => i.productId === item.productId);
          const commRate = matched?.commissionRate || 10.0;
          const commAmount = Number(((item.totalPrice * commRate) / 100).toFixed(2));
          const payout = Number((item.totalPrice - commAmount).toFixed(2));

          await tx.commission.create({
            data: {
              orderId: newOrder.id,
              orderItemId: item.id,
              vendorId: item.vendorId,
              saleAmount: item.totalPrice,
              commissionRate: commRate,
              commissionAmount: commAmount,
              vendorPayout: payout,
              status: 'PENDING',
            },
          });
        }

        // If coupon applied, increment usage
        if (couponRecord) {
          await tx.coupon.update({
            where: { code: couponRecord.code },
            data: { usedCount: { increment: 1 } },
          });
        }

        return newOrder;
      });

      // Clear cart
      await cartService.clearCart(userId);
      return createdOrder;
    }

    // In-memory fallback
    const customer = store.users.find(u => u.id === userId);
    if (!customer) throw new AppError('Customer not found', 404);

    // Decrement stock
    for (const item of itemsToOrder) {
      const prod = store.products.find(p => p.id === item.productId);
      if (prod) prod.stock -= item.quantity;
    }

    const orderItems: OrderItemEntity[] = itemsToOrder.map((item, idx) => ({
      id: `item-${Date.now()}-${idx}`,
      orderId,
      productId: item.productId,
      productName: item.productName,
      vendorId: item.vendorId,
      vendorName: item.vendorName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: item.totalPrice,
      status: 'PLACED',
    }));

    const newOrder: OrderEntity = {
      id: orderId,
      orderNumber,
      customerId: userId,
      customerName: customer.name,
      customerEmail: customer.email,
      status: 'PLACED',
      subtotal,
      discount,
      shipping,
      tax,
      total: finalTotal,
      couponCode: data.couponCode || null,
      shippingAddress: data.shippingAddress,
      items: orderItems,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    store.orders.unshift(newOrder);

    // Record Payment
    store.payments.push({
      id: `pay-${Date.now()}`,
      orderId,
      amount: finalTotal,
      gateway: data.paymentGateway,
      status: 'PENDING',
      createdAt: new Date(),
    });

    // Record Vendor Commissions
    for (const item of orderItems) {
      const matched = itemsToOrder.find(i => i.productId === item.productId);
      const commRate = matched?.commissionRate || 10.0;
      const commAmount = Number(((item.totalPrice * commRate) / 100).toFixed(2));
      const payout = Number((item.totalPrice - commAmount).toFixed(2));

      const comm: CommissionEntity = {
        id: `comm-${Date.now()}-${item.id}`,
        orderId,
        orderItemId: item.id,
        vendorId: item.vendorId,
        vendorName: item.vendorName,
        saleAmount: item.totalPrice,
        commissionRate: commRate,
        commissionAmount: commAmount,
        vendorPayout: payout,
        status: 'PENDING',
        createdAt: new Date(),
      };
      store.commissions.push(comm);
    }

    if (couponRecord) {
      const c = store.coupons.find(cp => cp.code === couponRecord.code);
      if (c) c.usedCount += 1;
    }

    // Clear cart
    await cartService.clearCart(userId);

    return newOrder;
  }

  async getCustomerOrders(customerId: string) {
    if (isDatabaseConnected()) {
      return await prisma.order.findMany({
        where: { customerId },
        include: {
          items: {
            include: {
              product: { include: { images: true } },
              vendor: { select: { id: true, businessName: true } },
            },
          },
          payment: true,
          invoice: true,
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    return store.orders.filter(o => o.customerId === customerId);
  }

  async getVendorOrders(vendorId: string) {
    if (isDatabaseConnected()) {
      // Find orders containing items for this vendor
      return await prisma.order.findMany({
        where: {
          items: { some: { vendorId } },
        },
        include: {
          items: {
            where: { vendorId },
            include: { product: { include: { images: true } } },
          },
          payment: true,
          customer: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    return store.orders
      .filter(o => o.items.some(i => i.vendorId === vendorId))
      .map(o => ({
        ...o,
        items: o.items.filter(i => i.vendorId === vendorId),
      }));
  }

  async getOrderById(orderId: string, userId: string, role: string, vendorId?: string) {
    if (isDatabaseConnected()) {
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: {
          items: {
            include: {
              product: { include: { images: true } },
              vendor: { select: { id: true, businessName: true } },
            },
          },
          payment: true,
          customer: { select: { id: true, name: true, email: true } },
          invoice: true,
          commissions: true,
        },
      });

      if (!order) throw new AppError('Order not found', 404);

      // Access control
      if (role === 'CUSTOMER' && order.customerId !== userId) {
        throw new AppError('Unauthorized to view this order', 403);
      }
      if (role === 'VENDOR') {
        const hasItem = order.items.some(i => i.vendorId === vendorId);
        if (!hasItem) throw new AppError('Unauthorized to view this order', 403);
      }

      return order;
    }

    const order = store.orders.find(o => o.id === orderId);
    if (!order) throw new AppError('Order not found', 404);

    if (role === 'CUSTOMER' && order.customerId !== userId) {
      throw new AppError('Unauthorized to view this order', 403);
    }
    if (role === 'VENDOR') {
      const hasItem = order.items.some(i => i.vendorId === vendorId);
      if (!hasItem) throw new AppError('Unauthorized to view this order', 403);
    }

    const payment = store.payments.find(p => p.orderId === order.id);
    const commissions = store.commissions.filter(c => c.orderId === order.id);

    return {
      ...order,
      payment,
      commissions,
    };
  }

  async cancelOrder(orderId: string, userId: string, role: string) {
    let order: any = null;

    if (isDatabaseConnected()) {
      order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) throw new AppError('Order not found', 404);

      if (role === 'CUSTOMER' && order.customerId !== userId) {
        throw new AppError('Unauthorized to cancel this order', 403);
      }

      if (['SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].includes(order.status)) {
        throw new AppError(`Cannot cancel order in ${order.status} status`, 400);
      }

      // Restore inventory & set status to CANCELLED in transaction
      const updated = await prisma.$transaction(async (tx) => {
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }

        await tx.commission.updateMany({
          where: { orderId },
          data: { status: 'CANCELLED' },
        });

        return await tx.order.update({
          where: { id: orderId },
          data: { status: 'CANCELLED' },
          include: { items: true, payment: true },
        });
      });

      return updated;
    }

    order = store.orders.find(o => o.id === orderId);
    if (!order) throw new AppError('Order not found', 404);

    if (role === 'CUSTOMER' && order.customerId !== userId) {
      throw new AppError('Unauthorized to cancel this order', 403);
    }

    if (['SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'].includes(order.status)) {
      throw new AppError(`Cannot cancel order in ${order.status} status`, 400);
    }

    // Restore stock
    for (const item of order.items) {
      const prod = store.products.find(p => p.id === item.productId);
      if (prod) prod.stock += item.quantity;
    }

    // Cancel commissions
    store.commissions
      .filter(c => c.orderId === orderId)
      .forEach(c => (c.status = 'CANCELLED'));

    order.status = 'CANCELLED';
    order.items.forEach((i: any) => (i.status = 'CANCELLED'));
    order.updatedAt = new Date();

    return order;
  }

  async updateOrderStatus(orderId: string, nextStatus: OrderStatus, role: string, vendorId?: string) {
    let currentStatus: OrderStatus = 'PLACED';

    if (isDatabaseConnected()) {
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) throw new AppError('Order not found', 404);
      currentStatus = order.status as OrderStatus;

      if (role === 'VENDOR') {
        const hasItem = order.items.some(i => i.vendorId === vendorId);
        if (!hasItem) throw new AppError('Unauthorized to update this order', 403);
      }
    } else {
      const order = store.orders.find(o => o.id === orderId);
      if (!order) throw new AppError('Order not found', 404);
      currentStatus = order.status;

      if (role === 'VENDOR') {
        const hasItem = order.items.some(i => i.vendorId === vendorId);
        if (!hasItem) throw new AppError('Unauthorized to update this order', 403);
      }
    }

    // Validate transition
    const validNext = this.allowedTransitions[currentStatus] || [];
    if (!validNext.includes(nextStatus) && role !== 'ADMIN') {
      throw new AppError(
        `Invalid status transition from ${currentStatus} to ${nextStatus}. Allowed: ${validNext.join(', ')}`,
        400
      );
    }

    // If transitioned to CANCELLED, restore inventory
    if (nextStatus === 'CANCELLED') {
      return await this.cancelOrder(orderId, '', 'ADMIN');
    }

    if (isDatabaseConnected()) {
      const updated = await prisma.order.update({
        where: { id: orderId },
        data: { status: nextStatus },
        include: { items: true, payment: true },
      });
      return updated;
    }

    const order = store.orders.find(o => o.id === orderId)!;
    order.status = nextStatus;
    order.items.forEach((i: any) => (i.status = nextStatus));
    order.updatedAt = new Date();

    return order;
  }
}

export const orderService = new OrderService();
