import path from 'node:path';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Role } from '../src/generated/prisma/client';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

interface VariantSeed {
  sku: string;
  colorName: string;
  motifName?: string | null;
  stockMeters: number;
  metersPerRoll: number;
  pricePerMeterEcer: number;
  pricePerRoll: number;
  minEcerMeters: number;
}

interface FabricSeed {
  slug: string;
  name: string;
  category: string;
  description: string;
  variants: VariantSeed[];
}

const fabrics: FabricSeed[] = [
  {
    slug: 'cotton-combed-30s',
    name: 'Cotton Combed 30s',
    category: 'Katun',
    description:
      'Katun combed halus dan breathable untuk kaos harian, seragam, dan produk custom sablon.',
    variants: [
      {
        sku: 'CC30-PUTIH',
        colorName: 'Putih',
        stockMeters: 175,
        metersPerRoll: 25,
        pricePerMeterEcer: 38000,
        pricePerRoll: 850000,
        minEcerMeters: 1,
      },
      {
        sku: 'CC30-HITAM',
        colorName: 'Hitam',
        stockMeters: 125,
        metersPerRoll: 25,
        pricePerMeterEcer: 38000,
        pricePerRoll: 850000,
        minEcerMeters: 1,
      },
      {
        sku: 'CC30-NAVY',
        colorName: 'Navy',
        stockMeters: 90,
        metersPerRoll: 25,
        pricePerMeterEcer: 38000,
        pricePerRoll: 850000,
        minEcerMeters: 1,
      },
    ],
  },
  {
    slug: 'cotton-combed-24s',
    name: 'Cotton Combed 24s',
    category: 'Katun',
    description:
      'Cotton combed dengan gramasi lebih tebal, cocok untuk kaos boxy, hoodie ringan, dan seragam.',
    variants: [
      {
        sku: 'CC24-PUTIH',
        colorName: 'Putih',
        stockMeters: 150,
        metersPerRoll: 25,
        pricePerMeterEcer: 43000,
        pricePerRoll: 960000,
        minEcerMeters: 1,
      },
      {
        sku: 'CC24-ABU',
        colorName: 'Abu Melange',
        stockMeters: 75,
        metersPerRoll: 25,
        pricePerMeterEcer: 43000,
        pricePerRoll: 960000,
        minEcerMeters: 1,
      },
    ],
  },
  {
    slug: 'rayon-viscose',
    name: 'Rayon Viscose',
    category: 'Rayon',
    description:
      'Rayon jatuh dan lembut dengan warna solid, favorit untuk gamis, dress, dan atasan.',
    variants: [
      {
        sku: 'RV-PUTIH',
        colorName: 'Putih',
        stockMeters: 140,
        metersPerRoll: 20,
        pricePerMeterEcer: 32000,
        pricePerRoll: 590000,
        minEcerMeters: 1,
      },
      {
        sku: 'RV-DUSTY-BLUE',
        colorName: 'Dusty Blue',
        stockMeters: 100,
        metersPerRoll: 20,
        pricePerMeterEcer: 32000,
        pricePerRoll: 590000,
        minEcerMeters: 1,
      },
      {
        sku: 'RV-TERRACOTTA',
        colorName: 'Terracotta',
        stockMeters: 60,
        metersPerRoll: 20,
        pricePerMeterEcer: 32000,
        pricePerRoll: 590000,
        minEcerMeters: 1,
      },
    ],
  },
  {
    slug: 'haruka-kotak',
    name: 'Haruka Kotak',
    category: 'Motif',
    description:
      'Kain motif kotak klasik dengan serat lembut untuk kemeja, dress, dan busana sekolah.',
    variants: [
      {
        sku: 'HK-BIRU',
        colorName: 'Kotak Biru',
        motifName: 'Kotak',
        stockMeters: 8,
        metersPerRoll: 15,
        pricePerMeterEcer: 28000,
        pricePerRoll: 390000,
        minEcerMeters: 2,
      },
      {
        sku: 'HK-MERAH',
        colorName: 'Kotak Merah',
        motifName: 'Kotak',
        stockMeters: 45,
        metersPerRoll: 15,
        pricePerMeterEcer: 28000,
        pricePerRoll: 390000,
        minEcerMeters: 2,
      },
    ],
  },
  {
    slug: 'shelby-twill',
    name: 'Shelby Twill',
    category: 'Twill',
    description:
      'Twill ringan bertekstur diagonal, nyaman untuk celana, jaket ringan, dan seragam.',
    variants: [
      {
        sku: 'ST-KHAKI',
        colorName: 'Khaki',
        stockMeters: 110,
        metersPerRoll: 20,
        pricePerMeterEcer: 45000,
        pricePerRoll: 820000,
        minEcerMeters: 1,
      },
      {
        sku: 'ST-HITAM',
        colorName: 'Hitam',
        stockMeters: 85,
        metersPerRoll: 20,
        pricePerMeterEcer: 45000,
        pricePerRoll: 820000,
        minEcerMeters: 1,
      },
    ],
  },
  {
    slug: 'kujira-linen-crepe',
    name: 'Kujira Linen Crepe',
    category: 'Linen',
    description:
      'Linen crepe bertekstur air dengan sirkulasi udara baik, cocok untuk busana musim panas.',
    variants: [
      {
        sku: 'KLC-NATURAL',
        colorName: 'Natural',
        stockMeters: 72,
        metersPerRoll: 18,
        pricePerMeterEcer: 55000,
        pricePerRoll: 900000,
        minEcerMeters: 1,
      },
      {
        sku: 'KLC-SAGE',
        colorName: 'Sage',
        stockMeters: 54,
        metersPerRoll: 18,
        pricePerMeterEcer: 55000,
        pricePerRoll: 900000,
        minEcerMeters: 1,
      },
    ],
  },
  {
    slug: 'jeanwest',
    name: 'Jeanwest',
    category: 'Denim',
    description:
      'Denim stretch ringan dengan warna indigo pekat untuk celana, jaket, dan overall.',
    variants: [
      {
        sku: 'JW-INDIGO',
        colorName: 'Indigo',
        stockMeters: 125,
        metersPerRoll: 25,
        pricePerMeterEcer: 48000,
        pricePerRoll: 1100000,
        minEcerMeters: 1,
      },
      {
        sku: 'JW-BLACK',
        colorName: 'Black',
        stockMeters: 50,
        metersPerRoll: 25,
        pricePerMeterEcer: 48000,
        pricePerRoll: 1100000,
        minEcerMeters: 1,
      },
    ],
  },
  {
    slug: 'papillon',
    name: 'Papillon',
    category: 'Motif',
    description:
      'Motif floral kecil dengan dasar krem, pas untuk blouse, dress, dan aksesori.',
    variants: [
      {
        sku: 'PP-KREM',
        colorName: 'Floral Krem',
        motifName: 'Floral',
        stockMeters: 80,
        metersPerRoll: 15,
        pricePerMeterEcer: 30000,
        pricePerRoll: 420000,
        minEcerMeters: 2,
      },
      {
        sku: 'PP-BIRU',
        colorName: 'Floral Biru',
        motifName: 'Floral',
        stockMeters: 65,
        metersPerRoll: 15,
        pricePerMeterEcer: 30000,
        pricePerRoll: 420000,
        minEcerMeters: 2,
      },
    ],
  },
  {
    slug: 'cotton-pe',
    name: 'Cotton PE',
    category: 'Katun',
    description:
      'Campuran polyester-cotton tahan kusut untuk seragam kerja dan kemeja.',
    variants: [
      {
        sku: 'CPE-PUTIH',
        colorName: 'Putih',
        stockMeters: 95,
        metersPerRoll: 25,
        pricePerMeterEcer: 29000,
        pricePerRoll: 680000,
        minEcerMeters: 1,
      },
      {
        sku: 'CPE-NAVY',
        colorName: 'Navy',
        stockMeters: 0,
        metersPerRoll: 25,
        pricePerMeterEcer: 29000,
        pricePerRoll: 680000,
        minEcerMeters: 1,
      },
    ],
  },
  {
    slug: 'toyobo-fodu',
    name: 'Toyobo Fodu',
    category: 'Katun',
    description:
      'Katun ringan dengan jatuh yang rapi untuk kemeja kerja dan busana harian.',
    variants: [
      {
        sku: 'TF-PUTIH',
        colorName: 'Putih',
        stockMeters: 130,
        metersPerRoll: 20,
        pricePerMeterEcer: 27000,
        pricePerRoll: 500000,
        minEcerMeters: 1,
      },
      {
        sku: 'TF-HITAM',
        colorName: 'Hitam',
        stockMeters: 65,
        metersPerRoll: 20,
        pricePerMeterEcer: 27000,
        pricePerRoll: 500000,
        minEcerMeters: 1,
      },
    ],
  },
];

const users = [
  {
    email: process.env.DEMO_ADMIN_EMAIL ?? 'admin@kainflow.test',
    password: process.env.DEMO_ADMIN_PASSWORD ?? 'kainflow-admin-demo',
    name: 'Admin KainFlow',
    role: Role.ADMIN,
  },
  {
    email: process.env.DEMO_STAFF_EMAIL ?? 'staff@kainflow.test',
    password: process.env.DEMO_STAFF_PASSWORD ?? 'kainflow-staff-demo',
    name: 'Staff KainFlow',
    role: Role.STAFF,
  },
];

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to seed the database');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    for (const fabricSeed of fabrics) {
      const fabric = await prisma.fabric.upsert({
        where: { slug: fabricSeed.slug },
        update: {
          name: fabricSeed.name,
          category: fabricSeed.category,
          description: fabricSeed.description,
          isActive: true,
        },
        create: {
          slug: fabricSeed.slug,
          name: fabricSeed.name,
          category: fabricSeed.category,
          description: fabricSeed.description,
        },
      });

      for (const variantSeed of fabricSeed.variants) {
        const existing = await prisma.fabricVariant.findUnique({
          where: { sku: variantSeed.sku },
          select: { id: true },
        });

        if (existing) {
          await prisma.fabricVariant.update({
            where: { sku: variantSeed.sku },
            data: {
              fabricId: fabric.id,
              colorName: variantSeed.colorName,
              motifName: variantSeed.motifName ?? null,
              metersPerRoll: variantSeed.metersPerRoll,
              pricePerMeterEcer: variantSeed.pricePerMeterEcer,
              pricePerRoll: variantSeed.pricePerRoll,
              minEcerMeters: variantSeed.minEcerMeters,
              isActive: true,
            },
          });
          continue;
        }

        await prisma.fabricVariant.create({
          data: {
            fabricId: fabric.id,
            sku: variantSeed.sku,
            colorName: variantSeed.colorName,
            motifName: variantSeed.motifName ?? null,
            stockMeters: variantSeed.stockMeters,
            metersPerRoll: variantSeed.metersPerRoll,
            pricePerMeterEcer: variantSeed.pricePerMeterEcer,
            pricePerRoll: variantSeed.pricePerRoll,
            minEcerMeters: variantSeed.minEcerMeters,
            stockMovements: {
              create: {
                type: 'INITIAL',
                deltaMeters: variantSeed.stockMeters,
                balanceAfter: variantSeed.stockMeters,
                note: 'Stok awal seed',
              },
            },
          },
        });
      }
    }

    for (const user of users) {
      const passwordHash = await bcrypt.hash(user.password, 10);
      await prisma.user.upsert({
        where: { email: user.email },
        update: {
          name: user.name,
          role: user.role,
          passwordHash,
        },
        create: {
          email: user.email,
          name: user.name,
          role: user.role,
          passwordHash,
        },
      });
    }

    const [fabricCount, variantCount, userCount] = await Promise.all([
      prisma.fabric.count(),
      prisma.fabricVariant.count(),
      prisma.user.count(),
    ]);
    console.log(
      `Seed selesai: ${fabricCount} kain, ${variantCount} varian, ${userCount} user.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Seed gagal:', error);
  process.exit(1);
});
