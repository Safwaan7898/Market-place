import { Request, Response, NextFunction } from 'express';
import { productService } from '../services/product.service';
import { createProductSchema, updateProductSchema } from '../validators/product.validator';
import { AuthenticatedRequest } from '../types';

export class ProductController {
  async getProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        q,
        query,
        category,
        brand,
        vendorId,
        minPrice,
        maxPrice,
        minRating,
        availability,
        sort,
        page,
        limit,
      } = req.query;

      const result = await productService.getProducts({
        query: (q || query) as string,
        category: category as string,
        brand: brand as string,
        vendorId: vendorId as string,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        minRating: minRating ? Number(minRating) : undefined,
        availability: availability === 'true',
        sort: sort as string,
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 12,
      });

      res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async getProductById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const product = await productService.getProductById(req.params.id);
      res.json({
        success: true,
        data: product,
      });
    } catch (err) {
      next(err);
    }
  }

  async createProduct(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = createProductSchema.parse(req.body);
      const vendorId = req.user?.vendorId;
      if (!vendorId) {
        res.status(403).json({ success: false, message: 'Vendor profile not found for user' });
        return;
      }

      const product = await productService.createProduct(vendorId, validated);
      res.status(201).json({
        success: true,
        message: 'Product created successfully',
        data: product,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateProduct(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = updateProductSchema.parse(req.body);
      const vendorId = req.user?.vendorId || '';
      const isAdmin = req.user?.role === 'ADMIN';

      const updated = await productService.updateProduct(
        req.params.id,
        vendorId,
        isAdmin,
        validated
      );

      res.json({
        success: true,
        message: 'Product updated successfully',
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteProduct(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const vendorId = req.user?.vendorId || '';
      const isAdmin = req.user?.role === 'ADMIN';

      await productService.deleteProduct(req.params.id, vendorId, isAdmin);
      res.json({
        success: true,
        message: 'Product deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  }
}

export const productController = new ProductController();
