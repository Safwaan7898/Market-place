import { Response, NextFunction } from 'express';
import { cartService } from '../services/cart.service';
import { addToCartSchema, updateCartItemSchema } from '../validators/cart.validator';
import { AuthenticatedRequest } from '../types';

export class CartController {
  async getCart(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const cart = await cartService.getCart(userId);
      res.json({ success: true, data: cart });
    } catch (err) {
      next(err);
    }
  }

  async addItem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const validated = addToCartSchema.parse(req.body);
      const cart = await cartService.addItem(userId, validated.productId, validated.quantity);
      res.json({
        success: true,
        message: 'Product added to cart',
        data: cart,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateItemQuantity(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const validated = updateCartItemSchema.parse(req.body);
      const cart = await cartService.updateItemQuantity(userId, req.params.id, validated.quantity);
      res.json({
        success: true,
        message: 'Cart quantity updated',
        data: cart,
      });
    } catch (err) {
      next(err);
    }
  }

  async removeItem(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const cart = await cartService.removeItem(userId, req.params.id);
      res.json({
        success: true,
        message: 'Item removed from cart',
        data: cart,
      });
    } catch (err) {
      next(err);
    }
  }

  async clearCart(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }
      const cart = await cartService.clearCart(userId);
      res.json({
        success: true,
        message: 'Cart cleared successfully',
        data: cart,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const cartController = new CartController();
