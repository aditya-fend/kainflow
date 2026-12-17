import { Redis } from 'ioredis';
import { getRedisUrl } from '../jobs/redis-connection';

export type DependencyStatus = 'ok' | 'down';

/**
 * Pings Redis with a short timeout so health checks stay fast even when Redis
 * is unreachable. Never throws.
 */
export async function pingRedis(
  url: string = getRedisUrl(),
): Promise<DependencyStatus> {
  let client: Redis | null = null;
  try {
    client = new Redis(url, {
      lazyConnect: true,
      connectTimeout: 1000,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
      enableOfflineQueue: false,
    });
    client.on('error', () => undefined);
    await client.connect();
    const pong = await client.ping();
    return pong === 'PONG' ? 'ok' : 'down';
  } catch {
    return 'down';
  } finally {
    if (client) {
      try {
        client.disconnect();
      } catch {
        // Ignore cleanup errors from an already closed connection.
      }
    }
  }
}
