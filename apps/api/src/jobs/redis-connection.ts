import type { RedisOptions } from 'bullmq';

export function getRedisUrl(): string {
  const url = process.env.REDIS_URL?.trim();
  return url && url.length > 0 ? url : 'redis://localhost:6379';
}

/**
 * Queue connection used by the API to enqueue jobs. Fails fast when Redis is
 * unavailable so order creation can record the failure without hanging.
 */
export function queueConnectionOptions(): RedisOptions {
  return {
    url: getRedisUrl(),
    maxRetriesPerRequest: 1,
    connectTimeout: 1500,
    retryStrategy: (times: number) => (times > 1 ? null : 200),
  };
}

/**
 * Worker connection must allow unlimited retries per BullMQ requirements, so
 * the worker can survive Redis restarts and reconnect.
 */
export function workerConnectionOptions(): RedisOptions {
  return {
    url: getRedisUrl(),
    maxRetriesPerRequest: null,
    connectTimeout: 5000,
  };
}
