import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Loan, Payment, SyncResponse } from '../src/types.ts';

interface LoanRow {
  id: string;
  customer_name: string;
  phone: string;
  note: string;
  start_date: string;
  total_days: number;
  face_amount: number;
  interest_cut: number;
  disbursed_amount: number;
  daily_amount: number;
  status: 'active' | 'completed';
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

interface PaymentRow {
  id: string;
  loan_id: string;
  collected_date: string;
  amount: number;
  kind: 'normal' | 'multi' | 'partial' | 'deferred';
  note: string;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

function rowToLoan(row: LoanRow): Loan {
  return {
    id: row.id,
    customerName: row.customer_name,
    phone: row.phone,
    note: row.note,
    startDate: row.start_date,
    totalDays: row.total_days,
    faceAmount: row.face_amount,
    interestCut: row.interest_cut,
    disbursedAmount: row.disbursed_amount,
    dailyAmount: row.daily_amount,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function rowToPayment(row: PaymentRow): Payment {
  return {
    id: row.id,
    loanId: row.loan_id,
    collectedDate: row.collected_date,
    amount: row.amount,
    kind: row.kind,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export class PhuongDatabase {
  readonly db: DatabaseSync;

  constructor(dbPath = path.resolve(process.cwd(), 'data/phuong.db')) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS loans (
        id TEXT PRIMARY KEY,
        customer_name TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        start_date TEXT NOT NULL,
        total_days INTEGER NOT NULL,
        face_amount INTEGER NOT NULL,
        interest_cut INTEGER NOT NULL,
        disbursed_amount INTEGER NOT NULL,
        daily_amount INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        loan_id TEXT NOT NULL,
        collected_date TEXT NOT NULL,
        amount INTEGER NOT NULL,
        kind TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted_at INTEGER
      );

      CREATE INDEX IF NOT EXISTS idx_payments_loan_id ON payments(loan_id);
      CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(collected_date);
    `);
  }

  getState(): SyncResponse {
    const loanRows = this.db
      .prepare('SELECT * FROM loans ORDER BY created_at DESC')
      .all() as unknown as LoanRow[];
    const paymentRows = this.db
      .prepare('SELECT * FROM payments ORDER BY collected_date DESC, created_at DESC')
      .all() as unknown as PaymentRow[];

    return {
      loans: loanRows.map(rowToLoan),
      payments: paymentRows.map(rowToPayment),
      serverTime: Date.now(),
    };
  }

  mergeState(incomingLoans: Loan[], incomingPayments: Payment[]): SyncResponse {
    const selectLoan = this.db.prepare('SELECT updated_at FROM loans WHERE id = ?');
    const upsertLoan = this.db.prepare(`
      INSERT INTO loans (
        id, customer_name, phone, note, start_date, total_days,
        face_amount, interest_cut, disbursed_amount, daily_amount,
        status, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        customer_name = excluded.customer_name,
        phone = excluded.phone,
        note = excluded.note,
        start_date = excluded.start_date,
        total_days = excluded.total_days,
        face_amount = excluded.face_amount,
        interest_cut = excluded.interest_cut,
        disbursed_amount = excluded.disbursed_amount,
        daily_amount = excluded.daily_amount,
        status = excluded.status,
        created_at = excluded.created_at,
        updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at
    `);

    const selectPayment = this.db.prepare('SELECT updated_at FROM payments WHERE id = ?');
    const upsertPayment = this.db.prepare(`
      INSERT INTO payments (
        id, loan_id, collected_date, amount, kind, note,
        created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        loan_id = excluded.loan_id,
        collected_date = excluded.collected_date,
        amount = excluded.amount,
        kind = excluded.kind,
        note = excluded.note,
        created_at = excluded.created_at,
        updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at
    `);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const loan of incomingLoans) {
        if (!loan?.id || typeof loan.updatedAt !== 'number') continue;
        const existing = selectLoan.get(loan.id) as { updated_at: number } | undefined;
        if (!existing || loan.updatedAt > existing.updated_at) {
          upsertLoan.run(
            loan.id,
            String(loan.customerName ?? '').trim(),
            String(loan.phone ?? '').trim(),
            String(loan.note ?? '').trim(),
            String(loan.startDate),
            Math.max(1, Math.round(Number(loan.totalDays) || 100)),
            Math.max(0, Math.round(Number(loan.faceAmount) || 0)),
            Math.max(0, Math.round(Number(loan.interestCut) || 0)),
            Math.max(0, Math.round(Number(loan.disbursedAmount) || 0)),
            Math.max(0, Math.round(Number(loan.dailyAmount) || 0)),
            loan.status === 'completed' ? 'completed' : 'active',
            Math.round(Number(loan.createdAt) || Date.now()),
            Math.round(loan.updatedAt),
            loan.deletedAt === null || loan.deletedAt === undefined ? null : Math.round(Number(loan.deletedAt))
          );
        }
      }

      for (const payment of incomingPayments) {
        if (!payment?.id || !payment?.loanId || typeof payment.updatedAt !== 'number') continue;
        const existing = selectPayment.get(payment.id) as { updated_at: number } | undefined;
        if (!existing || payment.updatedAt > existing.updated_at) {
          upsertPayment.run(
            payment.id,
            payment.loanId,
            String(payment.collectedDate),
            Math.max(0, Math.round(Number(payment.amount) || 0)),
            payment.kind,
            String(payment.note ?? '').trim(),
            Math.round(Number(payment.createdAt) || Date.now()),
            Math.round(payment.updatedAt),
            payment.deletedAt === null || payment.deletedAt === undefined ? null : Math.round(Number(payment.deletedAt))
          );
        }
      }

      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }

    return this.getState();
  }

  close(): void {
    this.db.close();
  }
}
