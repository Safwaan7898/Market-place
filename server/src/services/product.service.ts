import { prisma, isDatabaseConnected } from '../config/db';
import { store, ProductEntity } from '../utils/mockStore';
import { elasticsearch } from '../config/elasticsearch';
import { AppError } from '../middleware/error.middleware';

export class ProductService {
  private generateSlug(name: string): string {
    return (
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '') +
      '-' +
      Math.floor(1000 + Math.random() * 9000)
    );
  }

  async getProducts(params: {
    query?: string;
    category?: string;
    brand?: string;
    vendorId?: string;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    availability?: boolean;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Number(params.page) || 1;
    const limit = Number(params.limit) || 12;
    const skip = (page - 1) * limit;

    // 1. Try Elasticsearch first if available
    if (elasticsearch.isConnected) {
      const esResult = await elasticsearch.searchProducts(params);
      if (esResult) {
        return esResult;
      }
    }

    // 2. Database / Prisma query if DB is connected
    if (isDatabaseConnected()) {
      const where: any = { isActive: true };

      if (params.query) {
        where.OR = [
          { name: { contains: params.query, mode: 'insensitive' } },
          { brand: { contains: params.query, mode: 'insensitive' } },
          { description: { contains: params.query, mode: 'insensitive' } },
        ];
      }

      if (params.category) {
        where.category = {
          OR: [{ id: params.category }, { slug: params.category }],
        };
      }

      if (params.brand) {
        where.brand = { equals: params.brand, mode: 'insensitive' };
      }

      if (params.vendorId) {
        where.vendorId = params.vendorId;
      }

      if (params.availability) {
        where.stock = { gt: 0 };
      }

      if (params.minPrice !== undefined || params.maxPrice !== undefined) {
        where.price = {};
        if (params.minPrice !== undefined) where.price.gte = Number(params.minPrice);
        if (params.maxPrice !== undefined) where.price.lte = Number(params.maxPrice);
      }

      if (params.minRating !== undefined) {
        where.rating = { gte: Number(params.minRating) };
      }

      let orderBy: any = { createdAt: 'desc' };
      if (params.sort === 'price_asc') orderBy = { price: 'asc' };
      else if (params.sort === 'price_desc') orderBy = { price: 'desc' };
      else if (params.sort === 'rating') orderBy = { rating: 'desc' };
      else if (params.sort === 'popularity') orderBy = { reviewCount: 'desc' };

      const [items, total] = await Promise.all([
        prisma.product.findMany({
          where,
          include: {
            images: true,
            vendor: {
              select: {
                id: true,
                businessName: true,
                approvalStatus: true,
              },
            },
            category: { select: { id: true, name: true, slug: true } },
          },
          orderBy,
          skip,
          take: limit,
        }),
        prisma.product.count({ where }),
      ]);

      return {
        items,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    }

    // 3. High performance in-memory repository fallback
    let filtered = store.products.filter(p => p.isActive);

    if (params.vendorId) {
      filtered = filtered.filter(p => p.vendorId === params.vendorId);
    }

    if (params.query) {
      const q = params.query.toLowerCase();
      filtered = filtered.filter(
        p =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }

    if (params.category) {
      const cat = params.category.toLowerCase();
      filtered = filtered.filter(
        p =>
          p.categoryId === params.category ||
          p.category?.slug.toLowerCase() === cat ||
          p.category?.name.toLowerCase() === cat
      );
    }

    if (params.brand) {
      const brandLower = params.brand.toLowerCase();
      filtered = filtered.filter(p => p.brand.toLowerCase() === brandLower);
    }

    if (params.availability) {
      filtered = filtered.filter(p => p.stock > 0);
    }

    if (params.minPrice !== undefined) {
      filtered = filtered.filter(p => p.price >= Number(params.minPrice));
    }

    if (params.maxPrice !== undefined) {
      filtered = filtered.filter(p => p.price <= Number(params.maxPrice));
    }

    if (params.minRating !== undefined) {
      filtered = filtered.filter(p => p.rating >= Number(params.minRating));
    }

    if (params.sort === 'price_asc') {
      filtered.sort((a, b) => a.price - b.price);
    } else if (params.sort === 'price_desc') {
      filtered.sort((a, b) => b.price - a.price);
    } else if (params.sort === 'rating') {
      filtered.sort((a, b) => b.rating - a.rating);
    } else if (params.sort === 'popularity') {
      filtered.sort((a, b) => b.reviewCount - a.reviewCount);
    } else {
      filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }

    const total = filtered.length;
    const paginated = filtered.slice(skip, skip + limit);

    return {
      items: paginated,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getProductById(idOrSlug: string) {
    if (isDatabaseConnected()) {
      const product = await prisma.product.findFirst({
        where: {
          OR: [{ id: idOrSlug }, { slug: idOrSlug }],
        },
        include: {
          images: true,
          vendor: {
            select: {
              id: true,
              businessName: true,
              businessDescription: true,
              approvalStatus: true,
              commissionRate: true,
            },
          },
          category: true,
          reviews: {
            include: { customer: { select: { id: true, name: true } } },
            orderBy: { createdAt: 'desc' },
          },
        },
      });

      if (!product) {
        throw new AppError('Product not found', 404);
      }
      return product;
    }

    const product = store.products.find(p => p.id === idOrSlug || p.slug === idOrSlug);
    if (!product) {
      throw new AppError('Product not found', 404);
    }

    const reviews = store.reviews.filter(r => r.productId === product.id);
    return {
      ...product,
      reviews,
    };
  }

  async createProduct(vendorId: string, data: {
    name: string;
    categoryId: string;
    description: string;
    price: number;
    compareAtPrice?: number | null;
    stock: number;
    brand: string;
    images: string[];
  }) {
    const slug = this.generateSlug(data.name);

    if (isDatabaseConnected()) {
      // Check vendor status
      const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
      if (!vendor || vendor.approvalStatus !== 'APPROVED') {
        throw new AppError('Vendor must be approved to create products', 403);
      }

      const product = await prisma.product.create({
        data: {
          vendorId,
          categoryId: data.categoryId,
          name: data.name,
          slug,
          description: data.description,
          price: data.price,
          compareAtPrice: data.compareAtPrice,
          stock: data.stock,
          brand: data.brand,
          isActive: true,
          images: {
            create: data.images.map((url, index) => ({
              url,
              isPrimary: index === 0,
            })),
          },
        },
        include: {
          images: true,
          vendor: true,
          category: true,
        },
      });

      // Index in Elasticsearch
      await elasticsearch.indexProduct(product);
      return product;
    }

    const vendor = store.vendors.find(v => v.id === vendorId);
    if (!vendor || vendor.approvalStatus !== 'APPROVED') {
      throw new AppError('Vendor must be approved to create products', 403);
    }

    const category = store.categories.find(c => c.id === data.categoryId);

    const newProduct: ProductEntity = {
      id: `prod-${Date.now()}`,
      vendorId,
      categoryId: data.categoryId,
      name: data.name,
      slug,
      description: data.description,
      price: data.price,
      compareAtPrice: data.compareAtPrice,
      stock: data.stock,
      brand: data.brand,
      rating: 0,
      reviewCount: 0,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      images: data.images.map((url, i) => ({
        id: `img-${Date.now()}-${i}`,
        url,
        isPrimary: i === 0,
      })),
      vendor,
      category,
    };

    store.products.unshift(newProduct);
    await elasticsearch.indexProduct(newProduct);
    return newProduct;
  }

  async updateProduct(productId: string, vendorId: string, isAdmin: boolean, data: any) {
    if (isDatabaseConnected()) {
      const existing = await prisma.product.findUnique({ where: { id: productId } });
      if (!existing) throw new AppError('Product not found', 404);

      if (!isAdmin && existing.vendorId !== vendorId) {
        throw new AppError('Unauthorized: You can only edit your own products', 403);
      }

      const updated = await prisma.product.update({
        where: { id: productId },
        data: {
          ...(data.name ? { name: data.name } : {}),
          ...(data.description ? { description: data.description } : {}),
          ...(data.price !== undefined ? { price: data.price } : {}),
          ...(data.compareAtPrice !== undefined ? { compareAtPrice: data.compareAtPrice } : {}),
          ...(data.stock !== undefined ? { stock: data.stock } : {}),
          ...(data.brand ? { brand: data.brand } : {}),
          ...(data.categoryId ? { categoryId: data.categoryId } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
        include: { images: true, vendor: true, category: true },
      });

      await elasticsearch.indexProduct(updated);
      return updated;
    }

    const index = store.products.findIndex(p => p.id === productId);
    if (index === -1) throw new AppError('Product not found', 404);

    const existing = store.products[index];
    if (!isAdmin && existing.vendorId !== vendorId) {
      throw new AppError('Unauthorized: You can only edit your own products', 403);
    }

    const updated: ProductEntity = {
      ...existing,
      ...data,
      updatedAt: new Date(),
    };

    store.products[index] = updated;
    await elasticsearch.indexProduct(updated);
    return updated;
  }

  async deleteProduct(productId: string, vendorId: string, isAdmin: boolean) {
    if (isDatabaseConnected()) {
      const existing = await prisma.product.findUnique({ where: { id: productId } });
      if (!existing) throw new AppError('Product not found', 404);

      if (!isAdmin && existing.vendorId !== vendorId) {
        throw new AppError('Unauthorized: You can only delete your own products', 403);
      }

      await prisma.product.delete({ where: { id: productId } });
      await elasticsearch.deleteProduct(productId);
      return { success: true };
    }

    const index = store.products.findIndex(p => p.id === productId);
    if (index === -1) throw new AppError('Product not found', 404);

    const existing = store.products[index];
    if (!isAdmin && existing.vendorId !== vendorId) {
      throw new AppError('Unauthorized: You can only delete your own products', 403);
    }

    store.products.splice(index, 1);
    await elasticsearch.deleteProduct(productId);
    return { success: true };
  }
}

export const productService = new ProductService();
