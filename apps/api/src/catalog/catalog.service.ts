import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toPublicFabric } from './catalog.mapper';
import type {
  FabricListResponse,
  PublicFabric,
} from './catalog.types';
import type { ListFabricsQueryDto } from './dto/list-fabrics-query.dto';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async listFabrics(query: ListFabricsQueryDto): Promise<FabricListResponse> {
    const search = query.search?.trim();
    const category = query.category?.trim();

    const fabrics = await this.prisma.fabric.findMany({
      where: {
        isActive: true,
        variants: { some: { isActive: true } },
        ...(category
          ? { category: { equals: category, mode: 'insensitive' as const } }
          : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                {
                  description: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
                {
                  category: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
                {
                  variants: {
                    some: {
                      isActive: true,
                      OR: [
                        {
                          colorName: {
                            contains: search,
                            mode: 'insensitive' as const,
                          },
                        },
                        {
                          motifName: {
                            contains: search,
                            mode: 'insensitive' as const,
                          },
                        },
                        {
                          sku: {
                            contains: search,
                            mode: 'insensitive' as const,
                          },
                        },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        variants: {
          where: { isActive: true },
          orderBy: { sku: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    const categoryRows = await this.prisma.fabric.findMany({
      where: { isActive: true },
      distinct: ['category'],
      select: { category: true },
      orderBy: { category: 'asc' },
    });

    return {
      items: fabrics.map(toPublicFabric),
      meta: {
        total: fabrics.length,
        categories: categoryRows.map((row) => row.category),
      },
    };
  }

  async getFabricBySlug(slug: string): Promise<PublicFabric> {
    const fabric = await this.prisma.fabric.findFirst({
      where: { slug, isActive: true },
      include: {
        variants: {
          where: { isActive: true },
          orderBy: { sku: 'asc' },
        },
      },
    });

    if (!fabric || fabric.variants.length === 0) {
      throw new NotFoundException('Kain tidak ditemukan');
    }

    return toPublicFabric(fabric);
  }
}
