import type { JobsOptions } from 'bullmq';

export const JOBS_QUEUE_NAME = 'kainflow-jobs';

export const JOB_NAMES = ['order-confirmed', 'stock-reconciliation'] as const;

export type JobName = (typeof JOB_NAMES)[number];

export const ORDER_CONFIRMED_JOB = 'order-confirmed' satisfies JobName;
export const STOCK_RECONCILIATION_JOB = 'stock-reconciliation' satisfies JobName;

export const ORDER_CONFIRMED_NOTIFICATION = 'ORDER_CONFIRMED';

export const STOCK_RECONCILIATION_CRON_ID = 'stock-reconciliation-cron';

/**
 * Retry policy shared by all KainFlow background jobs:
 * 3 attempts with exponential backoff starting at 1 second.
 */
export const JOB_RETRY_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 1000 },
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 100 },
} satisfies JobsOptions;

export function isJobName(value: string): value is JobName {
  return (JOB_NAMES as readonly string[]).includes(value);
}

export function isDemoFailureAllowed(): boolean {
  return process.env.NODE_ENV !== 'production';
}
