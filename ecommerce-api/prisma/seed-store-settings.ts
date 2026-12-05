import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg(process.env.DATABASE_URL!),
});

async function main() {
  const existing = await prisma.storeSetting.findUnique({
    where: { key: 'whatsappNumber' },
  });
  if (!existing) {
    await prisma.storeSetting.create({
      data: { key: 'whatsappNumber', value: '254726726423' },
    });
  }
  console.log('Initial WhatsApp store setting is ready.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
