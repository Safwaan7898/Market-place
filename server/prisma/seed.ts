import { PrismaClient } from '@prisma/client';
import {
  SEED_USERS,
  SEED_VENDORS,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_COUPONS,
  SEED_REVIEWS,
} from '../src/utils/seedData';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Prisma Database Seed...');

  // 1. Seed Users
  for (const u of SEED_USERS) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        id: u.id,
        name: u.name,
        email: u.email,
        passwordHash: u.passwordHash,
        role: u.role,
        isActive: u.isActive,
      },
    });
  }
  console.log(`✅ Seeded ${SEED_USERS.length} users`);

  // 2. Seed Vendors
  for (const v of SEED_VENDORS) {
    await prisma.vendor.upsert({
      where: { userId: v.userId },
      update: {},
      create: {
        id: v.id,
        userId: v.userId,
        businessName: v.businessName,
        businessDescription: v.businessDescription,
        phone: v.phone,
        address: v.address,
        approvalStatus: v.approvalStatus,
        commissionRate: v.commissionRate,
      },
    });
  }
  console.log(`✅ Seeded ${SEED_VENDORS.length} vendors`);

  // 3. Seed Categories
  for (const c of SEED_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: {
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        imageUrl: c.imageUrl,
      },
    });
  }
  console.log(`✅ Seeded ${SEED_CATEGORIES.length} categories`);

  // 4. Seed Products
  for (const p of SEED_PRODUCTS) {
    const createdProduct = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        id: p.id,
        vendorId: p.vendorId,
        categoryId: p.categoryId,
        name: p.name,
        slug: p.slug,
        description: p.description,
        price: p.price,
        compareAtPrice: p.compareAtPrice,
        stock: p.stock,
        brand: p.brand,
        rating: p.rating,
        reviewCount: p.reviewCount,
        isActive: p.isActive,
      },
    });

    // Seed images
    for (let i = 0; i < p.images.length; i++) {
      await prisma.productImage.create({
        data: {
          productId: createdProduct.id,
          url: p.images[i],
          isPrimary: i === 0,
        },
      });
    }
  }
  console.log(`✅ Seeded ${SEED_PRODUCTS.length} products`);

  // 5. Seed Coupons
  for (const cp of SEED_COUPONS) {
    await prisma.coupon.upsert({
      where: { code: cp.code },
      update: {},
      create: {
        id: cp.id,
        code: cp.code,
        discountType: cp.discountType,
        discountValue: cp.discountValue,
        minimumOrderAmount: cp.minimumOrderAmount,
        maximumDiscount: cp.maximumDiscount,
        startDate: cp.startDate,
        expiryDate: cp.expiryDate,
        usageLimit: cp.usageLimit,
        usedCount: cp.usedCount,
        isActive: cp.isActive,
      },
    });
  }
  console.log(`✅ Seeded ${SEED_COUPONS.length} coupons`);

  // 6. Seed Reviews
  for (const r of SEED_REVIEWS) {
    await prisma.review.create({
      data: {
        id: r.id,
        productId: r.productId,
        customerId: r.customerId,
        orderId: r.orderId,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
      },
    }).catch(() => {
      // Review might already exist
    });
  }
  console.log(`✅ Seeded reviews`);

  console.log('🎉 Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
