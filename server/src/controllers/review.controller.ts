import { Request, Response, NextFunction } from 'express';
import { reviewService } from '../services/review.service';
import { AuthenticatedRequest } from '../types';

export class ReviewController {
  async createReview(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const customerId = req.user?.userId;
      if (!customerId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const { productId, rating, comment } = req.body;
      if (!productId || !rating || !comment) {
        res.status(400).json({ success: false, message: 'Product ID, rating, and comment are required' });
        return;
      }

      const review = await reviewService.createReview(customerId, {
        productId,
        rating: Number(rating),
        comment,
      });

      res.status(201).json({
        success: true,
        message: 'Review submitted successfully',
        data: review,
      });
    } catch (err) {
      next(err);
    }
  }

  async getProductReviews(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const productId = req.params.id || req.params.productId;
      const reviews = await reviewService.getProductReviews(productId);
      res.json({
        success: true,
        data: reviews,
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteReview(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId || '';
      const role = req.user?.role || 'CUSTOMER';
      const result = await reviewService.deleteReview(req.params.id, userId, role);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
}

export const reviewController = new ReviewController();
