import { describe, expect, it } from 'vitest';
import { PhuongDatabase } from '../server/db.ts';
import type { Loan, Payment } from '../src/types.ts';

describe('PhuongDatabase sync merge', () => {
  it('merges loans and payments with last-write-wins by updatedAt', () => {
    const db = new PhuongDatabase(':memory:');
    const loanV1: Loan = {
      id: 'l1',
      customerName: 'Cô Lan',
      phone: '0901',
      note: '',
      startDate: '2026-12-01',
      totalDays: 100,
      faceAmount: 10_000_000,
      interestCut: 2_000_000,
      disbursedAmount: 8_000_000,
      dailyAmount: 100_000,
      status: 'active',
      createdAt: 1000,
      updatedAt: 2000,
      deletedAt: null,
    };

    const pay1: Payment = {
      id: 'p1',
      loanId: 'l1',
      collectedDate: '2026-12-01',
      amount: 100_000,
      kind: 'normal',
      note: '',
      createdAt: 1500,
      updatedAt: 2000,
      deletedAt: null,
    };

    db.mergeState([loanV1], [pay1]);

    // Stale update (updatedAt 1500 < 2000) must NOT overwrite
    const staleLoan: Loan = { ...loanV1, customerName: 'Tên cũ', updatedAt: 1500 };
    // Newer tombstone on payment (updatedAt 3000 > 2000) MUST overwrite
    const deletedPay: Payment = { ...pay1, deletedAt: 3000, updatedAt: 3000 };

    const merged = db.mergeState([staleLoan], [deletedPay]);
    expect(merged.loans).toHaveLength(1);
    expect(merged.loans[0].customerName).toBe('Cô Lan');
    expect(merged.payments).toHaveLength(1);
    expect(merged.payments[0].deletedAt).toBe(3000);

    db.close();
  });
});
