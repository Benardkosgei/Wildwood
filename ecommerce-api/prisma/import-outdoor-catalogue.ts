import 'dotenv/config';
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = resolve(scriptDir, '../..');
const sourceDir = join(projectRoot, 'Products to be added');
const publicProductDir = join(projectRoot, 'ecommerce-web', 'public', 'products');

const sourceNames = readdirSync(sourceDir).filter((name) => /\.jpe?g$/i.test(name));
const imageFile = (name: string) => {
  const found = sourceNames.find((candidate) => candidate === name);
  if (!found) throw new Error(`Product image not found: ${name}`);
  return found;
};

const products = [
  {
    name: 'Safari Glamping Tent with Veranda',
    slug: 'safari-glamping-tent-with-veranda',
    category: 'safari-tents-lodges',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.26 PM (1).jpeg'),
  },
  {
    name: 'Thatched Safari Lodge Pavilion',
    slug: 'thatched-safari-lodge-pavilion',
    category: 'safari-tents-lodges',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.26 PM.jpeg'),
  },
  {
    name: 'Large Event Marquee',
    slug: 'large-event-marquee',
    category: 'event-marquees',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.27 PM.jpeg'),
  },
  {
    name: 'Safari Canvas Tent with Deck',
    slug: 'safari-canvas-tent-with-deck',
    category: 'safari-tents-lodges',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.28 PM (1).jpeg'),
  },
  {
    name: 'Safari Lodge Deck Canopy',
    slug: 'safari-lodge-deck-canopy',
    category: 'shade-structures',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.28 PM.jpeg'),
  },
  {
    name: 'Outdoor Dining Gazebo',
    slug: 'outdoor-dining-gazebo',
    category: 'shade-structures',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.29 PM (1).jpeg'),
  },
  {
    name: 'Canvas Event Marquee',
    slug: 'canvas-event-marquee',
    category: 'event-marquees',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.29 PM.jpeg'),
  },
  {
    name: 'Pickup Truck Canvas Canopy',
    slug: 'pickup-truck-canvas-canopy',
    category: 'safari-vehicle-accessories',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.30 PM (1).jpeg'),
  },
  {
    name: 'Minibus Seat Upholstery',
    slug: 'minibus-seat-upholstery',
    category: 'safari-vehicle-accessories',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.30 PM.jpeg'),
  },
  {
    name: 'Cantilever Patio Umbrella',
    slug: 'cantilever-patio-umbrella',
    category: 'shade-structures',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.31 PM (1).jpeg'),
  },
  {
    name: 'Covered Walkway Canopy',
    slug: 'covered-walkway-canopy',
    category: 'shade-structures',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.31 PM.jpeg'),
  },
  {
    name: 'Folding Director Chair',
    slug: 'folding-director-chair',
    category: 'outdoor-furniture',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.32 PM (1).jpeg'),
  },
  {
    name: 'Freestanding Pyramid Canopy',
    slug: 'freestanding-pyramid-canopy',
    category: 'shade-structures',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.32 PM (2).jpeg'),
  },
  {
    name: 'Retractable Patio Awning',
    slug: 'retractable-patio-awning',
    category: 'shade-structures',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.32 PM.jpeg'),
  },
  {
    name: 'Garden Picnic Table and Umbrella Set',
    slug: 'garden-picnic-table-umbrella-set',
    category: 'outdoor-furniture',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.33 PM (1).jpeg'),
  },
  {
    name: 'Bistro Patio Set with Umbrella',
    slug: 'bistro-patio-set-with-umbrella',
    category: 'outdoor-furniture',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.33 PM.jpeg'),
  },
  {
    name: 'Safari Vehicle Seat Upholstery',
    slug: 'safari-vehicle-seat-upholstery',
    category: 'safari-vehicle-accessories',
    image: imageFile('WhatsApp Image 2026-12-04 at 11.22.34 PM.jpeg'),
  },
];

const categories = [
  { name: 'Safari Tents & Lodges', slug: 'safari-tents-lodges' },
  { name: 'Event Marquees', slug: 'event-marquees' },
  { name: 'Shade Structures', slug: 'shade-structures' },
  { name: 'Outdoor Furniture', slug: 'outdoor-furniture' },
  { name: 'Safari Vehicle Accessories', slug: 'safari-vehicle-accessories' },
];

mkdirSync(publicProductDir, { recursive: true });

const prisma = new PrismaClient({
  adapter: new PrismaPg(process.env.DATABASE_URL!),
});

async function main() {
  const categoryIds = new Map<string, string>();
  for (const category of categories) {
    const saved = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name },
      create: category,
    });
    categoryIds.set(category.slug, saved.id);
  }

  const archived = await prisma.product.updateMany({
    where: { sku: { in: ['WW-HP-001', 'WW-SW-001', 'WW-PS-001'] } },
    data: { status: 'ARCHIVED' },
  });

  for (const [index, product] of products.entries()) {
    const imageName = `${product.slug}.jpeg`;
    copyFileSync(join(sourceDir, product.image), join(publicProductDir, imageName));
    const sku = `WW-OUT-${String(index + 1).padStart(3, '0')}`;
    const categoryId = categoryIds.get(product.category);
    if (!categoryId) throw new Error(`Category not created: ${product.category}`);

    await prisma.product.upsert({
      where: { sku },
      update: {
        name: product.name,
        slug: product.slug,
        categoryId,
        status: 'ACTIVE',
        regularPrice: null,
        stockQuantity: 0,
        images: {
          deleteMany: {},
          create: {
            url: `/products/${imageName}`,
            altText: product.name,
            sortOrder: 0,
          },
        },
      },
      create: {
        name: product.name,
        slug: product.slug,
        sku,
        shortDescription: 'Outdoor collection product. Pricing and availability are provided on request.',
        status: 'ACTIVE',
        regularPrice: null,
        currency: 'KES',
        stockQuantity: 0,
        categoryId,
        publishedAt: new Date(),
        images: {
          create: {
            url: `/products/${imageName}`,
            altText: product.name,
            sortOrder: 0,
          },
        },
      },
    });
  }

  console.log(
    `Imported ${products.length} outdoor products and their images; archived ${archived.count} development electronics products.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
