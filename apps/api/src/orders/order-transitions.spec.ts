import {
  getAllowedNextStatuses,
  isCancellableStatus,
  isValidTransition,
} from './order-transitions';

describe('order transitions', () => {
  it.each([
    ['PENDING', 'CONFIRMED'],
    ['PENDING', 'CANCELLED'],
    ['CONFIRMED', 'READY'],
    ['CONFIRMED', 'CANCELLED'],
    ['READY', 'COMPLETED'],
  ] as const)('mengizinkan %s → %s', (from, to) => {
    expect(isValidTransition(from, to)).toBe(true);
  });

  it.each([
    ['PENDING', 'READY'],
    ['PENDING', 'COMPLETED'],
    ['CONFIRMED', 'COMPLETED'],
    ['READY', 'CANCELLED'],
    ['COMPLETED', 'READY'],
    ['COMPLETED', 'CANCELLED'],
    ['CANCELLED', 'PENDING'],
    ['CANCELLED', 'CONFIRMED'],
  ] as const)('menolak %s → %s', (from, to) => {
    expect(isValidTransition(from, to)).toBe(false);
  });

  it('hanya mengizinkan cancel dari PENDING atau CONFIRMED', () => {
    expect(isCancellableStatus('PENDING')).toBe(true);
    expect(isCancellableStatus('CONFIRMED')).toBe(true);
    expect(isCancellableStatus('READY')).toBe(false);
    expect(isCancellableStatus('COMPLETED')).toBe(false);
    expect(isCancellableStatus('CANCELLED')).toBe(false);
  });

  it('mengembalikan status lanjutan yang sah', () => {
    expect(getAllowedNextStatuses('PENDING')).toEqual([
      'CONFIRMED',
      'CANCELLED',
    ]);
    expect(getAllowedNextStatuses('COMPLETED')).toEqual([]);
  });
});
