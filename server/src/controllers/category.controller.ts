import { Request, Response, NextFunction } from 'express';
import { prisma, isDatabaseConnected } from '../config/db';
import { store } from '../utils/mockStore';
import { createCategorySchema, updateCategorySchema } from '../validators/product.validator';
import { AppError } from '../middleware/error.middleware';

export class CategoryController {
  async getCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (isDatabaseConnected()) {
        const categories = await prisma.category.findMany({
          include: {
            _count: { select: { products: true } },
          },
          orderBy: { name: 'asc' },
        });
        res.json({ success: true, data: categories });
        return;
      }

      const categoriesWithCount = store.categories.map(c => ({
        ...c,
        _count: {
          products: store.products.filter(p => p.categoryId === c.id && p.isActive).length,
        },
      }));

      res.json({ success: true, data: categoriesWithCount });
    } catch (err) {
      next(err);
    }
  }

  async getCategoryById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      if (isDatabaseConnected()) {
        const category = await prisma.category.findFirst({
          where: { OR: [{ id }, { slug: id }] },
          include: { _count: { select: { products: true } } },
        });
        if (!category) throw new AppError('Category not found', 404);
        res.json({ success: true, data: category });
        return;
      }

      const category = store.categories.find(c => c.id === id || c.slug === id);
      if (!category) throw new AppError('Category not found', 404);

      const count = store.products.filter(p => p.categoryId === category.id && p.isActive).length;
      res.json({ success: true, data: { ...category, _count: { products: count } } });
    } catch (err) {
      next(err);
    }
  }

  async createCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = createCategorySchema.parse(req.body);
      const slug = (validated.slug || validated.name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');

      if (isDatabaseConnected()) {
        // Check for duplicates
        const existing = await prisma.category.findFirst({
          where: { OR: [{ name: validated.name }, { slug }] },
        });
        if (existing) {
          throw new AppError('Category with this name or slug already exists', 409);
        }

        const cat = await prisma.category.create({
          data: {
            name: validated.name,
            slug,
            description: validated.description || null,
            imageUrl: validated.imageUrl || null,
            parentId: validated.parentId || null,
            isActive: validated.isActive ?? true,
          },
        });
        res.status(201).json({ success: true, message: 'Category created successfully', data: cat });
        return;
      }

      const duplicate = store.categories.find(
        c => c.name.toLowerCase() === validated.name.toLowerCase() || c.slug === slug
      );
      if (duplicate) {
        throw new AppError('Category with this name or slug already exists', 409);
      }

      const newCat = {
        id: `cat-${Date.now()}`,
        name: validated.name,
        slug,
        description: validated.description || null,
        imageUrl: validated.imageUrl || null,
        isActive: validated.isActive ?? true,
        parentId: validated.parentId || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      store.categories.push(newCat);
      res.status(201).json({ success: true, message: 'Category created successfully', data: newCat });
    } catch (err) {
      next(err);
    }
  }

  async updateCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const validated = updateCategorySchema.parse(req.body);

      if (isDatabaseConnected()) {
        const existing = await prisma.category.findUnique({ where: { id } });
        if (!existing) throw new AppError('Category not found', 404);

        if (validated.name || validated.slug) {
          const duplicate = await prisma.category.findFirst({
            where: {
              id: { not: id },
              OR: [
                ...(validated.name ? [{ name: validated.name }] : []),
                ...(validated.slug ? [{ slug: validated.slug }] : []),
              ],
            },
          });
          if (duplicate) throw new AppError('Category name or slug already in use', 409);
        }

        const updated = await prisma.category.update({
          where: { id },
          data: {
            ...(validated.name ? { name: validated.name } : {}),
            ...(validated.slug ? { slug: validated.slug } : {}),
            ...(validated.description !== undefined ? { description: validated.description } : {}),
            ...(validated.imageUrl !== undefined ? { imageUrl: validated.imageUrl } : {}),
            ...(validated.isActive !== undefined ? { isActive: validated.isActive } : {}),
          },
        });
        res.json({ success: true, message: 'Category updated successfully', data: updated });
        return;
      }

      const index = store.categories.findIndex(c => c.id === id);
      if (index === -1) throw new AppError('Category not found', 404);

      const existing = store.categories[index];
      const updated = {
        ...existing,
        ...validated,
        updatedAt: new Date(),
      };
      store.categories[index] = updated;
      res.json({ success: true, message: 'Category updated successfully', data: updated });
    } catch (err) {
      next(err);
    }
  }

  async deleteCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      if (isDatabaseConnected()) {
        const existing = await prisma.category.findUnique({
          where: { id },
          include: { _count: { select: { products: true } } },
        });
        if (!existing) throw new AppError('Category not found', 404);

        if (existing._count.products > 0) {
          // Soft deactivation to preserve product references
          const deactivated = await prisma.category.update({
            where: { id },
            data: { isActive: false },
          });
          res.json({ success: true, message: 'Category deactivated successfully', data: deactivated });
          return;
        }

        await prisma.category.delete({ where: { id } });
        res.json({ success: true, message: 'Category deleted successfully' });
        return;
      }

      const index = store.categories.findIndex(c => c.id === id);
      if (index === -1) throw new AppError('Category not found', 404);

      const productCount = store.products.filter(p => p.categoryId === id).length;
      if (productCount > 0) {
        store.categories[index].isActive = false;
        store.categories[index].updatedAt = new Date();
        res.json({ success: true, message: 'Category deactivated successfully', data: store.categories[index] });
        return;
      }

      store.categories.splice(index, 1);
      res.json({ success: true, message: 'Category deleted successfully' });
    } catch (err) {
      next(err);
    }
  }
}

export const categoryController = new CategoryController();
