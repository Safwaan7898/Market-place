import { Request, Response, NextFunction } from 'express';
import { prisma, isDatabaseConnected } from '../config/db';
import { store } from '../utils/mockStore';
import { createCategorySchema } from '../validators/product.validator';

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

  async createCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validated = createCategorySchema.parse(req.body);

      if (isDatabaseConnected()) {
        const cat = await prisma.category.create({ data: validated });
        res.status(201).json({ success: true, data: cat });
        return;
      }

      const newCat = {
        id: `cat-${Date.now()}`,
        name: validated.name,
        slug: validated.slug,
        description: validated.description || null,
        imageUrl: validated.imageUrl || null,
        parentId: validated.parentId || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      store.categories.push(newCat);
      res.status(201).json({ success: true, data: newCat });
    } catch (err) {
      next(err);
    }
  }
}

export const categoryController = new CategoryController();
