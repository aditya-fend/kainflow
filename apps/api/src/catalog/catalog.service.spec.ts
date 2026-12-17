import { NotFoundException } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('CatalogService', () => {
  it('throws NotFoundException when the slug is unknown or inactive', async () => {
    const prisma = {
      fabric: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService;

    const service = new CatalogService(prisma);

    await expect(service.getFabricBySlug('tidak-ada')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('returns categories and mapped fabrics for listFabrics', async () => {
    const prisma = {
      fabric: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([])
          .mockResolvedValueOnce([{ category: 'Katun' }, { category: 'Rayon' }]),
      },
    } as unknown as PrismaService;

    const service = new CatalogService(prisma);
    const result = await service.listFabrics({ search: 'cotton' });

    expect(result).toEqual({
      items: [],
      meta: { total: 0, categories: ['Katun', 'Rayon'] },
    });
  });
});
