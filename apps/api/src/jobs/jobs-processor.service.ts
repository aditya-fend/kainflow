import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import type { Prisma } from '../generated/prisma/client';
import { JobRunStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import {
  isDemoFailureAllowed,
  ORDER_CONFIRMED_JOB,
  ORDER_CONFIRMED_NOTIFICATION,
} from './jobs.constants';
import type {
  JobPayload,
  JobResult,
  OrderConfirmedPayload,
  OrderConfirmedResult,
  StockReconciliationPayload,
  StockReconciliationResult,
} from './jobs.types';
import type { JobName } from './jobs.constants';
import { reconcileVariantStock } from './reconciliation';

const DEMO_FAILURE_MESSAGE = 'Simulasi kegagalan job (demo)';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Job gagal tanpa pesan error';
}

function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

@Injectable()
export class JobsProcessorService {
  private readonly logger = new Logger(JobsProcessorService.name);

  constructor(private readonly prisma: PrismaService) {}

  async process(
    job: Job<JobPayload, JobResult, JobName>,
  ): Promise<JobResult> {
    const bullJobId = String(job.id);

    await this.prisma.jobRun.upsert({
      where: { bullJobId },
      update: {
        status: JobRunStatus.ACTIVE,
        attemptsMade: { increment: 1 },
        lastError: null,
      },
      create: {
        bullJobId,
        queueName: job.queueName,
        name: job.name,
        status: JobRunStatus.ACTIVE,
        attemptsMade: 1,
        payload: toJsonValue(job.data),
      },
    });

    try {
      const result =
        job.name === ORDER_CONFIRMED_JOB
          ? await this.handleOrderConfirmed(
              job.data as OrderConfirmedPayload,
            )
          : await this.handleStockReconciliation(
              job.data as StockReconciliationPayload,
            );

      await this.prisma.jobRun.update({
        where: { bullJobId },
        data: {
          status: JobRunStatus.COMPLETED,
          result: toJsonValue(result),
          lastError: null,
        },
      });

      this.logger.log(`Job ${job.name} (${bullJobId}) selesai`);
      return result;
    } catch (error) {
      this.logger.warn(
        `Job ${job.name} (${bullJobId}) gagal: ${errorMessage(error)}`,
      );
      throw error;
    }
  }

  async handleOrderConfirmed(
    payload: OrderConfirmedPayload,
  ): Promise<OrderConfirmedResult> {
    if (payload.simulateFailure && isDemoFailureAllowed()) {
      throw new Error(DEMO_FAILURE_MESSAGE);
    }

    const order = await this.prisma.order.findUnique({
      where: { id: payload.orderId },
      select: {
        id: true,
        code: true,
        channel: true,
      },
    });

    if (!order) {
      throw new Error(`Order ${payload.orderId} tidak ditemukan`);
    }

    const existing = await this.prisma.notification.findFirst({
      where: {
        orderId: order.id,
        type: ORDER_CONFIRMED_NOTIFICATION,
      },
      select: { id: true },
    });

    if (existing) {
      this.logger.log(
        `Notifikasi ${ORDER_CONFIRMED_NOTIFICATION} untuk ${order.code} sudah ada (idempoten)`,
      );
      return {
        orderId: order.id,
        notificationId: existing.id,
        type: ORDER_CONFIRMED_NOTIFICATION,
        channel: order.channel,
        deduplicated: true,
      };
    }

    const notification = await this.prisma.notification.create({
      data: {
        orderId: order.id,
        type: ORDER_CONFIRMED_NOTIFICATION,
        payload: toJsonValue({
          orderId: order.id,
          code: order.code,
          channel: order.channel,
        }),
      },
      select: { id: true },
    });

    // Adapter email/WhatsApp sengaja di-mock untuk MVP: cukup log terstruktur.
    this.logger.log(
      `[mock-notifier] ${ORDER_CONFIRMED_NOTIFICATION} order ${order.code} (${order.channel})`,
    );

    return {
      orderId: order.id,
      notificationId: notification.id,
      type: ORDER_CONFIRMED_NOTIFICATION,
      channel: order.channel,
      deduplicated: false,
    };
  }

  async handleStockReconciliation(
    payload: StockReconciliationPayload,
  ): Promise<StockReconciliationResult> {
    if (payload.simulateFailure && isDemoFailureAllowed()) {
      throw new Error(DEMO_FAILURE_MESSAGE);
    }

    const [variants, groupedMovements] = await this.prisma.$transaction([
      this.prisma.fabricVariant.findMany({
        select: {
          id: true,
          sku: true,
          colorName: true,
          motifName: true,
          stockMeters: true,
          fabric: { select: { name: true } },
        },
        orderBy: { sku: 'asc' },
      }),
      this.prisma.stockMovement.groupBy({
        by: ['variantId'],
        _sum: { deltaMeters: true },
      }),
    ]);

    const ledgerTotals = new Map<string, number>();
    for (const row of groupedMovements) {
      ledgerTotals.set(row.variantId, row._sum.deltaMeters ?? 0);
    }

    const summary = reconcileVariantStock(variants, ledgerTotals);
    const result: StockReconciliationResult = {
      checkedAt: new Date().toISOString(),
      ...summary,
    };

    this.logger.log(
      `Rekonsiliasi stok selesai: ${result.okCount}/${result.totalVariants} varian cocok, ${result.mismatchCount} selisih`,
    );

    return result;
  }
}
