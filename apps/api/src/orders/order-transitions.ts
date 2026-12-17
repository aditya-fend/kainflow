import type { OrderStatus } from '../generated/prisma/enums';

export const TRANSITION_TARGETS = [
  'CONFIRMED',
  'READY',
  'COMPLETED',
] as const satisfies readonly OrderStatus[];

export type TransitionTarget = (typeof TRANSITION_TARGETS)[number];

const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['READY', 'CANCELLED'],
  READY: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

const CANCELLABLE_STATUSES: OrderStatus[] = ['PENDING', 'CONFIRMED'];

export function getAllowedNextStatuses(status: OrderStatus): OrderStatus[] {
  return NEXT_STATUSES[status];
}

export function isValidTransition(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  return NEXT_STATUSES[from].includes(to);
}

export function isCancellableStatus(status: OrderStatus): boolean {
  return CANCELLABLE_STATUSES.includes(status);
}
