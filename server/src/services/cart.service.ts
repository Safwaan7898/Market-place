import { redis } from '../config/redis';
import { prisma, isDatabaseConnected } from '../config/db';
import { store, CartItemEntity } from '../utils/mockStore';
import { AppError } from '../middleware/error.middleware';

export class CartService {
  private getRedisKey(userId: string): string {
    return `cart:${userId}`;
  }

  async getCart(userId: string) {
    // 1. Check Redis cache first
    const cached = await redis.get(this.getRedisKey(userId));
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        // Refresh live product data and check stock
        const enrichedItems = await this.enrichCartItems(parsed);
        return {
          items: enrichedItems,
          ...this.calculateTotals(enrichedItems),
        };
      } catch {
        // Cache parse issue, fallback
      }
    }

    // 2. Database or store fallback
    let items: CartItemEntity[] = [];
    if (isDatabaseConnected()) {
      const dbCart = await prisma.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: {
              product: {
                include: { images: true, vendor: true, category: true },
              },
            },
          },
        },
      });

      if (dbCart) {
        items = dbCart.items.map(i => ({
          id: i.id,
          productId: i.productId,
          quantity: i.quantity,
          product: {
            id: i.product.id,
            name: i.product.name,
            slug: i.product.slug,
            price: i.product.price,
            stock: i.product.stock,
            brand: i.product.brand,
            images: i.product.images,
            vendorId: i.product.vendorId,
            vendor: i.product.vendor as any,
          } as any,
        }));
      }
    } else {
      items = store.carts.get(userId) || [];
      items = await this.enrichCartItems(items);
    }

    // Update Redis cache (TTL 7 days)
    await redis.set(this.getRedisKey(userId), JSON.stringify(items), 'EX', 7 * 24 * 3600);

    return {
      items,
      ...this.calculateTotals(items),
    };
  }

  async addItem(userId: string, productId: string, quantity: number) {
    // 1. Validate product exists and has sufficient stock
    const product = await this.findProduct(productId);
    if (!product || !product.isActive) {
      throw new AppError('Product not found or unavailable', 404);
    }

    if (product.stock < quantity) {
      throw new AppError(`Insufficient stock. Only ${product.stock} units available.`, 400);
    }

    let items = (await this.getCart(userId)).items;
    const existingIndex = items.findIndex(i => i.productId === productId);

    if (existingIndex > -1) {
      const newQty = items[existingIndex].quantity + quantity;
      if (product.stock < newQty) {
        throw new AppError(`Cannot add more. Only ${product.stock} units available.`, 400);
      }
      items[existingIndex].quantity = newQty;
    } else {
      items.push({
        id: `cart-item-${Date.now()}`,
        productId,
        quantity,
        product,
      });
    }

    // Persist to store & Redis
    store.carts.set(userId, items);
    await redis.set(this.getRedisKey(userId), JSON.stringify(items), 'EX', 7 * 24 * 3600);

    return {
      items,
      ...this.calculateTotals(items),
    };
  }

  async updateItemQuantity(userId: string, itemIdOrProductId: string, quantity: number) {
    let items = (await this.getCart(userId)).items;
    const item = items.find(i => i.id === itemIdOrProductId || i.productId === itemIdOrProductId);
    if (!item) {
      throw new AppError('Item not in cart', 404);
    }

    const product = await this.findProduct(item.productId);
    if (!product || product.stock < quantity) {
      throw new AppError(`Requested quantity exceeds available stock (${product?.stock || 0})`, 400);
    }

    item.quantity = quantity;

    store.carts.set(userId, items);
    await redis.set(this.getRedisKey(userId), JSON.stringify(items), 'EX', 7 * 24 * 3600);

    return {
      items,
      ...this.calculateTotals(items),
    };
  }

  async removeItem(userId: string, itemIdOrProductId: string) {
    let items = (await this.getCart(userId)).items;
    items = items.filter(i => i.id !== itemIdOrProductId && i.productId !== itemIdOrProductId);

    store.carts.set(userId, items);
    await redis.set(this.getRedisKey(userId), JSON.stringify(items), 'EX', 7 * 24 * 3600);

    return {
      items,
      ...this.calculateTotals(items),
    };
  }

  async clearCart(userId: string) {
    store.carts.delete(userId);
    await redis.del(this.getRedisKey(userId));
    return { items: [], subtotal: 0, totalItems: 0 };
  }

  private async findProduct(productId: string) {
    if (isDatabaseConnected()) {
      return (await prisma.product.findUnique({
        where: { id: productId },
        include: { images: true, vendor: true, category: true },
      })) as any;
    }
    return store.products.find(p => p.id === productId);
  }

  private async enrichCartItems(items: CartItemEntity[]): Promise<CartItemEntity[]> {
    const enriched: CartItemEntity[] = [];
    for (const item of items) {
      const product = await this.findProduct(item.productId);
      if (product && product.isActive) {
        enriched.push({
          id: item.id,
          productId: item.productId,
          quantity: item.quantity,
          product,
        });
      }
    }
    return enriched;
  }

  private calculateTotals(items: CartItemEntity[]) {
    let subtotal = 0;
    let totalItems = 0;
    for (const item of items) {
      const price = item.product?.price || 0;
      subtotal += price * item.quantity;
      totalItems += item.quantity;
    }
    return {
      subtotal,
      totalItems,
    };
  }
}

export const cartService = new CartService();
