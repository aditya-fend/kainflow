import type { JobRun } from '../generated/prisma/client';
import type { JobRunResponse } from './jobs.types';

export function toJobRunResponse(run: JobRun): JobRunResponse {
  return {
    id: run.id,
    bullJobId: run.bullJobId,
    queueName: run.queueName,
    name: run.name,
    status: run.status,
    attemptsMade: run.attemptsMade,
    lastError: run.lastError,
    payload: run.payload,
    result: run.result,
    createdAt: run.createdAt.toISOString(),
    updatedAt: run.updatedAt.toISOString(),
  };
}
