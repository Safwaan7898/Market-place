import { prisma, isDatabaseConnected } from '../config/db';
import { store, ReviewEntity } from '../utils/mockStore';
import { AppError } from '../middleware/error.middleware';

export class ReviewService {
  async createReview(customerId: string, data: {
    productId: string;
    rating: number;
    comment: string;
  }) {
    if (data.rating < 1 || data.rating > 5) {
      throw new AppError('Rating must be between 1 and 5 stars', 400);
    }

    // 1. Rule 22: Only customers who purchased a product should be able to review it!
    let verifiedOrder: any = null;

    if (isDatabaseConnected()) {
      verifiedOrder = await prisma.order.findFirst({
        where: {
          customerId,
          status: { in: ['PACKED', 'SHIPPED', 'DELIVERED'] },
          items: { some: { productId: data.productId } },
        },
      });

      if (!verifiedOrder) {
        throw new AppError(
          'Verified Purchase Required: You can only review products you have purchased and received from the marketplace.',
          403
        );
      }

      // Check for duplicate review
      const existing = await prisma.review.findFirst({
        where: { customerId, productId: data.productId },
      });
      if (existing) {
        throw new AppError('You have already submitted a review for this product', 409);
      }

      const review = await prisma.review.create({
        data: {
          productId: data.productId,
          customerId,
          orderId: verifiedOrder.id,
          rating: data.rating,
          comment: data.comment,
        },
        include: {
          customer: { select: { id: true, name: true } },
        },
      });

      // Recalculate average rating for product
      const reviews = await prisma.review.findMany({ where: { productId: data.productId } });
      const avg = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
      await prisma.product.update({
        where: { id: data.productId },
        data: {
          rating: Number(avg.toFixed(1)),
          reviewCount: reviews.length,
        },
      });

      return review;
    }

    // In-memory fallback
    verifiedOrder = store.orders.find(
      o =>
        o.customerId === customerId &&
        ['PACKED', 'SHIPPED', 'DELIVERED'].includes(o.status) &&
        o.items.some(i => i.productId === data.productId)
    );

    if (!verifiedOrder) {
      throw new AppError(
        'Verified Purchase Required: You can only review products you have purchased from the marketplace.',
        403
      );
    }

    const existing = store.reviews.find(
      r => r.customerId === customerId && r.productId === data.productId
    );
    if (existing) {
      throw new AppError('You have already submitted a review for this product', 409);
    }

    const customer = store.users.find(u => u.id === customerId);

    const newReview: ReviewEntity = {
      id: `review-${Date.now()}`,
      productId: data.productId,
      customerId,
      customerName: customer?.name || 'Verified Customer',
      orderId: verifiedOrder.id,
      rating: data.rating,
      comment: data.comment,
      createdAt: new Date(),
    };

    store.reviews.unshift(newReview);

    // Update product stats
    const product = store.products.find(p => p.id === data.productId);
    if (product) {
      const prodReviews = store.reviews.filter(r => r.productId === data.productId);
      const avg = prodReviews.reduce((sum, r) => sum + r.rating, 0) / prodReviews.length;
      product.rating = Number(avg.toFixed(1));
      product.reviewCount = prodReviews.length;
    }

    return newReview;
  }

  async getProductReviews(productId: string) {
    if (isDatabaseConnected()) {
      return await prisma.review.findMany({
        where: { productId },
        include: { customer: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      });
    }

    return store.reviews.filter(r => r.productId === productId);
  }
}

export const reviewService = new ReviewService();
