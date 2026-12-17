import type { AuditLog, User } from '../generated/prisma/client';

export interface AuditActor {
  id: string;
  name: string;
  email: string;
}

export interface AuditLogResponse {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actor: AuditActor | null;
  metadata: unknown;
  createdAt: string;
}

export function toAuditLogResponse(
  log: AuditLog & { actor: AuditActor | null },
): AuditLogResponse {
  return {
    id: log.id,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    actor: log.actor
      ? { id: log.actor.id, name: log.actor.name, email: log.actor.email }
      : null,
    metadata: log.metadata,
    createdAt: log.createdAt.toISOString(),
  };
}

export type AuditActorRecord = Pick<User, 'id' | 'name' | 'email'>;
