import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Development seed script cannot run in production');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg(process.env.DATABASE_URL!),
});

async function main() {
  const superAdmin = await prisma.role.upsert({
    where: { name: 'SUPER_ADMIN' },
    update: {},
    create: {
      name: 'SUPER_ADMIN',
      description: 'Full platform administration',
    },
  });

  const adminEmail = 'admin@wildwood.local';
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: await argon2.hash('ChangeMe-Admin-2026'),
      profile: { create: {} },
      roles: {
        create: { roleId: superAdmin.id },
      },
    },
  });

  const categories = [
    ['Electronics', 'electronics'],
    ['Home & Living', 'home-living'],
    ['Fashion', 'fashion'],
    ['Sports', 'sports'],
  ];
  for (const [name, slug] of categories) {
    await prisma.category.upsert({
      where: { slug },
      update: { name },
      create: { name, slug },
    });
  }

  const electronics = await prisma.category.findUniqueOrThrow({
    where: { slug: 'electronics' },
  });
  const brand = await prisma.brand.upsert({
    where: { slug: 'wildwood-select' },
    update: {},
    create: { name: 'Wildwood Select', slug: 'wildwood-select' },
  });

  const products = [
    ['Wireless Headphones', 'wireless-headphones', 'WW-HP-001', 3499],
    ['Smart Watch', 'smart-watch', 'WW-SW-001', 5999],
    ['Portable Speaker', 'portable-speaker', 'WW-PS-001', 2799],
  ];

  for (const [name, slug, sku, price] of products) {
    await prisma.product.upsert({
      where: { sku: String(sku) },
      update: { name: String(name), status: 'ACTIVE' },
      create: {
        name: String(name),
        slug: String(slug),
        sku: String(sku),
        status: 'ACTIVE',
        regularPrice: String(price),
        stockQuantity: 25,
        categoryId: electronics.id,
        brandId: brand.id,
        publishedAt: new Date(),
        inventory: { create: { quantity: 25 } },
      },
    });
  }

  console.log(`Seeded development data. Admin: ${admin.email}`);
}

main()
  .finally(async () => prisma.$disconnect())
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
