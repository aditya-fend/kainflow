import { Injectable, NotFoundException } from '@nestjs/common';
import { JobRunStatus, OrderStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import {
  adminMovementInclude,
  adminVariantInclude,
  toAdminVariant,
  toStockMovement,
} from './admin.mapper';
import type {
  AdminVariantListResponse,
  DashboardSummaryResponse,
  VariantMovementsResponse,
} from './admin.types';
import type { ListVariantsQueryDto } from './dto/list-variants-query.dto';

const LOW_STOCK_LIMIT = 8;
const RECENT_ORDER_LIMIT = 5;
const MOVEMENT_LIMIT = 100;

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async listVariants(
    query: ListVariantsQueryDto,
  ): Promise<AdminVariantListResponse> {
    const search = query.search?.trim();
    const where = {
      isActive: true,
      fabric: { isActive: true },
      ...(search
        ? {
            OR: [
              { sku: { contains: search, mode: 'insensitive' as const } },
              {
                colorName: { contains: search, mode: 'insensitive' as const },
              },
              {
                motifName: { contains: search, mode: 'insensitive' as const },
              },
              {
                fabric: {
                  name: { contains: search, mode: 'insensitive' as const },
                },
              },
              {
                fabric: {
                  category: { contains: search, mode: 'insensitive' as const },
                },
              },
            ],
          }
        : {}),
    };

    const variants = await this.prisma.fabricVariant.findMany({
      where,
      include: adminVariantInclude,
      orderBy: [{ fabric: { name: 'asc' } }, { sku: 'asc' }],
    });

    return {
      items: variants.map(toAdminVariant),
      meta: { total: variants.length },
    };
  }

  async getVariantMovements(id: string): Promise<VariantMovementsResponse> {
    const variant = await this.prisma.fabricVariant.findUnique({
      where: { id },
      include: adminVariantInclude,
    });

    if (!variant) {
      throw new NotFoundException('Varian kain tidak ditemukan');
    }

    const [total, movements] = await this.prisma.$transaction([
      this.prisma.stockMovement.count({ where: { variantId: id } }),
      this.prisma.stockMovement.findMany({
        where: { variantId: id },
        include: adminMovementInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: MOVEMENT_LIMIT,
      }),
    ]);

    return {
      variant: toAdminVariant(variant),
      items: movements.map(toStockMovement),
      meta: { total },
    };
  }

  async getDashboardSummary(): Promise<DashboardSummaryResponse> {
    const [
      activeVariants,
      statusGroups,
      totalOrders,
      recentOrders,
      jobGroups,
      totalJobs,
    ] = await Promise.all([
      this.prisma.fabricVariant.findMany({
        where: { isActive: true, fabric: { isActive: true } },
        include: adminVariantInclude,
        orderBy: [{ stockMeters: 'asc' }, { sku: 'asc' }],
      }),
      this.prisma.order.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.order.count(),
      this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: RECENT_ORDER_LIMIT,
        select: {
          id: true,
          code: true,
          channel: true,
          status: true,
          paymentStatus: true,
          customerName: true,
          totalAmount: true,
          createdAt: true,
        },
      }),
      this.prisma.jobRun.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.jobRun.count(),
    ]);

    const variants = activeVariants.map(toAdminVariant);
    const byStatus = Object.fromEntries(
      Object.values(OrderStatus).map((status) => [status, 0]),
    ) as Record<OrderStatus, number>;
    for (const group of statusGroups) {
      byStatus[group.status] = group._count._all;
    }

    const jobCount = (status: JobRunStatus): number =>
      jobGroups.find((group) => group.status === status)?._count._all ?? 0;

    const flaggedVariants = variants.filter(
      (variant) =>
        variant.stockStatus === 'LOW' || variant.stockStatus === 'OUT',
    );

    return {
      generatedAt: new Date().toISOString(),
      stock: {
        totalVariants: variants.length,
        totalStockMeters: variants.reduce(
          (total, variant) => total + variant.stockMeters,
          0,
        ),
        outOfStockVariants: variants.filter(
          (variant) => variant.stockStatus === 'OUT',
        ).length,
        lowStockCount: flaggedVariants.filter(
          (variant) => variant.stockStatus === 'LOW',
        ).length,
        lowStockVariants: flaggedVariants.slice(0, LOW_STOCK_LIMIT),
      },
      orders: {
        total: totalOrders,
        byStatus,
        recent: recentOrders.map((order) => ({
          id: order.id,
          code: order.code,
          channel: order.channel,
          status: order.status,
          paymentStatus: order.paymentStatus,
          customerName: order.customerName,
          totalAmount: Number(order.totalAmount.toString()),
          createdAt: order.createdAt.toISOString(),
        })),
      },
      jobs: {
        total: totalJobs,
        failed: jobCount(JobRunStatus.FAILED),
        active: jobCount(JobRunStatus.ACTIVE) + jobCount(JobRunStatus.QUEUED),
      },
    };
  }
}
