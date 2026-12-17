import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Queue, type RedisOptions } from 'bullmq';
import type { Prisma } from '../generated/prisma/client';
import { JobRunStatus } from '../generated/prisma/enums';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import {
  isDemoFailureAllowed,
  isJobName,
  JOB_NAMES,
  JOB_RETRY_OPTIONS,
  JOBS_QUEUE_NAME,
  ORDER_CONFIRMED_JOB,
  STOCK_RECONCILIATION_CRON_ID,
  STOCK_RECONCILIATION_JOB,
  type JobName,
} from './jobs.constants';
import { toJobRunResponse } from './job-run.mapper';
import type {
  JobListResponse,
  JobPayload,
  JobResult,
  JobRunResponse,
  OrderConfirmedPayload,
  StockReconciliationPayload,
} from './jobs.types';
import { queueConnectionOptions } from './redis-connection';

const JOB_LIST_LIMIT = 100;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Kesalahan tidak diketahui';
}

function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

/**
 * BullMQ custom job ids reject a single colon (used internally for repeatable
 * jobs), so deterministic ids use hyphens instead.
 */
export function orderConfirmedJobId(orderId: string): string {
  return `${ORDER_CONFIRMED_JOB}-${orderId}`;
}

function sanitizeRetryPayload(
  name: JobName,
  payload: Prisma.JsonValue | null,
): JobPayload {
  const base =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? { ...(payload as Record<string, unknown>) }
      : {};

  // Flag demo hanya untuk memicu kegagalan awal; retry manual harus bisa sukses.
  delete base.simulateFailure;

  if (name === STOCK_RECONCILIATION_JOB) {
    return {
      triggerId:
        typeof base.triggerId === 'string' && base.triggerId.length > 0
          ? base.triggerId
          : STOCK_RECONCILIATION_CRON_ID,
      requestedBy:
        typeof base.requestedBy === 'string' ? base.requestedBy : null,
    } satisfies StockReconciliationPayload;
  }

  expectOrderPayload(base);
  return base as unknown as OrderConfirmedPayload;
}

function expectOrderPayload(payload: Record<string, unknown>): void {
  if (
    typeof payload.orderId !== 'string' ||
    typeof payload.code !== 'string' ||
    typeof payload.channel !== 'string'
  ) {
    throw new BadRequestException('Payload job order-confirmed tidak valid');
  }
}

@Injectable()
export class JobsService implements OnModuleDestroy {
  private readonly logger = new Logger(JobsService.name);
  private queue: Queue<JobPayload, JobResult, JobName> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async onModuleDestroy(): Promise<void> {
    const queue = this.queue;
    this.queue = null;
    if (queue) {
      await queue.close().catch(() => undefined);
    }
  }

  async listJobs(filters: {
    status?: JobRunStatus;
    name?: JobName;
  }): Promise<JobListResponse> {
    const where = {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.name ? { name: filters.name } : {}),
    };

    const [total, runs] = await this.prisma.$transaction([
      this.prisma.jobRun.count({ where }),
      this.prisma.jobRun.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: JOB_LIST_LIMIT,
      }),
    ]);

    return {
      items: runs.map(toJobRunResponse),
      meta: { total },
    };
  }

  /**
   * Enqueues the order-confirmed job after the order transaction commits.
   * Never throws: a queue outage must not fail order creation; the failure is
   * recorded on the JobRun row instead.
   */
  async enqueueOrderConfirmed(order: {
    id: string;
    code: string;
    channel: string;
  }): Promise<void> {
    const bullJobId = orderConfirmedJobId(order.id);
    const payload: OrderConfirmedPayload = {
      orderId: order.id,
      code: order.code,
      channel: order.channel,
    };

    try {
      await this.prisma.jobRun.upsert({
        where: { bullJobId },
        update: {},
        create: {
          bullJobId,
          queueName: JOBS_QUEUE_NAME,
          name: ORDER_CONFIRMED_JOB,
          status: JobRunStatus.QUEUED,
          payload: toJsonValue(payload),
        },
      });
    } catch (error) {
      this.logger.error(
        `Gagal mencatat JobRun ${bullJobId}: ${errorMessage(error)}`,
      );
      return;
    }

    try {
      const queue = this.getQueue();
      await queue.add(ORDER_CONFIRMED_JOB, payload, {
        ...JOB_RETRY_OPTIONS,
        jobId: bullJobId,
      });
    } catch (error) {
      const message = errorMessage(error);
      this.logger.warn(`Gagal enqueue ${bullJobId}: ${message}`);
      await this.prisma.jobRun
        .update({
          where: { bullJobId },
          data: {
            status: JobRunStatus.FAILED,
            lastError: `Gagal enqueue ke Redis: ${message}`,
          },
        })
        .catch(() => undefined);
      await this.resetQueue();
    }
  }

  async triggerReconciliation(
    actor: AuthUser,
    options: { simulateFailure?: boolean } = {},
  ): Promise<JobRunResponse> {
    const simulateFailure = options.simulateFailure === true;
    if (simulateFailure && !isDemoFailureAllowed()) {
      throw new BadRequestException(
        'Simulasi kegagalan hanya tersedia di environment non-production',
      );
    }

    const triggerId = randomUUID();
    const bullJobId = `${STOCK_RECONCILIATION_JOB}-${triggerId}`;
    const payload: StockReconciliationPayload = {
      triggerId,
      requestedBy: actor.id,
      ...(simulateFailure ? { simulateFailure: true } : {}),
    };

    const jobRun = await this.prisma.jobRun.create({
      data: {
        bullJobId,
        queueName: JOBS_QUEUE_NAME,
        name: STOCK_RECONCILIATION_JOB,
        status: JobRunStatus.QUEUED,
        payload: toJsonValue(payload),
      },
    });

    try {
      const queue = this.getQueue();
      await queue.add(STOCK_RECONCILIATION_JOB, payload, {
        ...JOB_RETRY_OPTIONS,
        jobId: bullJobId,
      });
    } catch (error) {
      const message = errorMessage(error);
      this.logger.warn(`Gagal enqueue ${bullJobId}: ${message}`);
      await this.prisma.jobRun
        .update({
          where: { id: jobRun.id },
          data: {
            status: JobRunStatus.FAILED,
            lastError: `Gagal enqueue ke Redis: ${message}`,
          },
        })
        .catch(() => undefined);
      await this.resetQueue();
      throw new ServiceUnavailableException(
        'Gagal mengantrekan job: Redis tidak dapat dihubungi',
      );
    }

    await this.audit.record({
      actorId: actor.id,
      action: 'RECONCILIATION_TRIGGERED',
      entityType: 'JobRun',
      entityId: jobRun.id,
      metadata: {
        bullJobId,
        name: STOCK_RECONCILIATION_JOB,
        simulateFailure,
      },
    });

    return toJobRunResponse(
      await this.prisma.jobRun.findUniqueOrThrow({ where: { id: jobRun.id } }),
    );
  }

  async retryJob(id: string, actor: AuthUser): Promise<JobRunResponse> {
    const jobRun = await this.prisma.jobRun.findUnique({ where: { id } });
    if (!jobRun) {
      throw new NotFoundException('Job tidak ditemukan');
    }
    if (jobRun.status !== JobRunStatus.FAILED) {
      throw new ConflictException(
        'Hanya job berstatus FAILED yang dapat di-retry',
      );
    }
    if (!isJobName(jobRun.name)) {
      throw new BadRequestException('Nama job tidak dikenal');
    }

    const payload = sanitizeRetryPayload(jobRun.name, jobRun.payload);
    const previousBullJobId = jobRun.bullJobId;
    const nextBullJobId = `${jobRun.name}-${jobRun.id}-retry-${Date.now()}`;

    await this.prisma.jobRun.update({
      where: { id: jobRun.id },
      data: {
        bullJobId: nextBullJobId,
        status: JobRunStatus.QUEUED,
        attemptsMade: 0,
        lastError: null,
        payload: toJsonValue(payload),
      },
    });

    try {
      const queue = this.getQueue();
      await queue.add(jobRun.name, payload, {
        ...JOB_RETRY_OPTIONS,
        jobId: nextBullJobId,
      });
    } catch (error) {
      const message = errorMessage(error);
      this.logger.warn(`Gagal enqueue retry ${nextBullJobId}: ${message}`);
      await this.prisma.jobRun
        .update({
          where: { id: jobRun.id },
          data: {
            bullJobId: previousBullJobId,
            status: JobRunStatus.FAILED,
            attemptsMade: jobRun.attemptsMade,
            lastError: jobRun.lastError,
            payload: (jobRun.payload ?? undefined) as
              | Prisma.InputJsonValue
              | undefined,
          },
        })
        .catch(() => undefined);
      await this.resetQueue();
      throw new ServiceUnavailableException(
        'Gagal mengantrekan ulang job: Redis tidak dapat dihubungi',
      );
    }

    await this.audit.record({
      actorId: actor.id,
      action: 'JOB_RETRIED',
      entityType: 'JobRun',
      entityId: jobRun.id,
      metadata: {
        name: jobRun.name,
        previousBullJobId,
        bullJobId: nextBullJobId,
        previousError: jobRun.lastError,
      },
    });

    return toJobRunResponse(
      await this.prisma.jobRun.findUniqueOrThrow({ where: { id: jobRun.id } }),
    );
  }

  /**
   * Registers the optional daily reconciliation scheduler (23:00 Asia/Jakarta)
   * when ENABLE_RECONCILIATION_CRON=true. Called by the worker entrypoint.
   */
  async ensureReconciliationCron(): Promise<void> {
    try {
      const queue = this.getQueue();
      await queue.upsertJobScheduler(
        // BullMQ mengetik parameter jobSchedulerId sebagai NameType (union nama job).
        STOCK_RECONCILIATION_CRON_ID as unknown as JobName,
        { pattern: '0 23 * * *', tz: 'Asia/Jakarta' },
        {
          name: STOCK_RECONCILIATION_JOB,
          data: {
            triggerId: STOCK_RECONCILIATION_CRON_ID,
            requestedBy: null,
          },
          opts: { ...JOB_RETRY_OPTIONS },
        },
      );
      this.logger.log(
        `Cron ${STOCK_RECONCILIATION_JOB} terdaftar (23:00 Asia/Jakarta, id: ${STOCK_RECONCILIATION_CRON_ID})`,
      );
    } catch (error) {
      this.logger.warn(
        `Gagal mendaftarkan cron rekonsiliasi: ${errorMessage(error)}`,
      );
      await this.resetQueue();
    }
  }

  getSupportedJobNames(): readonly JobName[] {
    return JOB_NAMES;
  }

  private getQueue(): Queue<JobPayload, JobResult, JobName> {
    if (!this.queue) {
      const queue = new Queue<JobPayload, JobResult, JobName>(
        JOBS_QUEUE_NAME,
        {
          connection: queueConnectionOptions() as RedisOptions,
          defaultJobOptions: JOB_RETRY_OPTIONS,
        },
      );
      queue.on('error', (error) => {
        this.logger.warn(`Redis queue error: ${error.message}`);
      });
      this.queue = queue;
    }
    return this.queue;
  }

  private async resetQueue(): Promise<void> {
    const queue = this.queue;
    this.queue = null;
    if (queue) {
      await queue.close().catch(() => undefined);
    }
  }
}
