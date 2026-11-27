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

      const isAvailable =
        availability === 'true' || availability === '1' || availability === (true as any)
          ? true
          : undefined;

      const result = await productService.getProducts({
        query: (q || query) as string,
        category: category as string,
        brand: brand as string,
        vendorId: vendorId as string,
        minPrice: minPrice !== undefined && minPrice !== '' ? Number(minPrice) : undefined,
        maxPrice: maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : undefined,
        minRating: minRating !== undefined && minRating !== '' ? Number(minRating) : undefined,
        availability: isAvailable,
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
        message: 'Product deactivated successfully',
      });
    } catch (err) {
      next(err);
    }
  }

  async addProductImages(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const vendorId = req.user?.vendorId || '';
      const isAdmin = req.user?.role === 'ADMIN';
      const productId = req.params.id;

      let imagesToAdd: { url: string; key?: string; altText?: string }[] = [];

      // Check if uploaded via multer
      const files = (req.files as Express.Multer.File[]) || (req.file ? [req.file] : []);
      if (files.length > 0) {
        const { uploadFile } = await import('../config/s3');
        for (const file of files) {
          const uploaded = await uploadFile(file.buffer, file.originalname, file.mimetype);
          imagesToAdd.push({
            url: uploaded.url,
            key: uploaded.key,
            altText: (req.body.altText as string) || file.originalname,
          });
        }
      } else if (req.body.images && Array.isArray(req.body.images)) {
        imagesToAdd = req.body.images.map((img: any) =>
          typeof img === 'string' ? { url: img } : img
        );
      } else if (req.body.url) {
        imagesToAdd = [{ url: req.body.url, key: req.body.key, altText: req.body.altText }];
      }

      if (imagesToAdd.length === 0) {
        res.status(400).json({ success: false, message: 'No images provided' });
        return;
      }

      const updatedImages = await productService.addProductImages(
        productId,
        vendorId,
        isAdmin,
        imagesToAdd
      );

      res.status(201).json({
        success: true,
        message: 'Images added successfully',
        data: updatedImages,
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteProductImage(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const vendorId = req.user?.vendorId || '';
      const isAdmin = req.user?.role === 'ADMIN';
      const { id: productId, imageId } = req.params;

      const remainingImages = await productService.deleteProductImage(
        productId,
        imageId,
        vendorId,
        isAdmin
      );

      res.json({
        success: true,
        message: 'Product image deleted successfully',
        data: remainingImages,
      });
    } catch (err) {
      next(err);
    }
  }

  async setPrimaryImage(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const vendorId = req.user?.vendorId || '';
      const isAdmin = req.user?.role === 'ADMIN';
      const { id: productId, imageId } = req.params;

      const updatedImages = await productService.setPrimaryImage(
        productId,
        imageId,
        vendorId,
        isAdmin
      );

      res.json({
        success: true,
        message: 'Primary image updated successfully',
        data: updatedImages,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const productController = new ProductController();
