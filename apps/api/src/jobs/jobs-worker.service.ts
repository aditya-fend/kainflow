import {
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { Worker, type Job } from 'bullmq';
import { JobRunStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import {
  JOBS_QUEUE_NAME,
  type JobName,
} from './jobs.constants';
import type { JobPayload, JobResult } from './jobs.types';
import { JobsProcessorService } from './jobs-processor.service';
import { JobsService } from './jobs.service';
import { workerConnectionOptions } from './redis-connection';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Job gagal tanpa pesan error';
}

@Injectable()
export class JobsWorkerService implements OnModuleDestroy {
  private readonly logger = new Logger(JobsWorkerService.name);
  private worker: Worker<JobPayload, JobResult, JobName> | null = null;

  constructor(
    private readonly processor: JobsProcessorService,
    private readonly jobsService: JobsService,
    private readonly prisma: PrismaService,
  ) {}

  start(): void {
    if (this.worker) {
      return;
    }

    const worker = new Worker<JobPayload, JobResult, JobName>(
      JOBS_QUEUE_NAME,
      async (job) => this.processor.process(job),
      {
        connection: workerConnectionOptions(),
        concurrency: 5,
      },
    );

    worker.on('completed', (job) => {
      this.logger.log(`BullMQ job ${job.name} (${job.id}) completed`);
    });

    worker.on('failed', (job, error) => {
      if (job) {
        void this.recordFailure(job, error);
      } else {
        this.logger.error(`BullMQ job gagal tanpa data: ${errorMessage(error)}`);
      }
    });

    worker.on('error', (error) => {
      this.logger.error(`BullMQ worker error: ${errorMessage(error)}`);
    });

    this.worker = worker;
    this.logger.log(`Worker ${JOBS_QUEUE_NAME} berjalan`);

    if (process.env.ENABLE_RECONCILIATION_CRON === 'true') {
      void this.jobsService.ensureReconciliationCron();
    }
  }

  async stop(): Promise<void> {
    const worker = this.worker;
    this.worker = null;
    if (worker) {
      await worker.close();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.stop();
  }

  private async recordFailure(
    job: Job<JobPayload, JobResult, JobName>,
    error: Error,
  ): Promise<void> {
    try {
      const bullJobId = String(job.id);
      const attempts = job.opts.attempts ?? 1;
      const isFinalAttempt = job.attemptsMade >= attempts;

      await this.prisma.jobRun.updateMany({
        where: { bullJobId },
        data: {
          status: isFinalAttempt
            ? JobRunStatus.FAILED
            : JobRunStatus.QUEUED,
          lastError: errorMessage(error),
        },
      });
    } catch (updateError) {
      this.logger.error(
        `Gagal memperbarui JobRun setelah kegagalan: ${errorMessage(updateError)}`,
      );
    }
  }
}
