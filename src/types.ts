export type LoanStatus = 'active' | 'completed';

export interface Loan {
  id: string;
  customerName: string;
  phone: string;
  note: string;
  startDate: string; // YYYY-MM-DD
  totalDays: number; // default 100 (3 tháng 10 ngày)
  faceAmount: number; // Mệnh giá / Tổng phải thu (VND)
  interestCut: number; // Tiền cắt lãi đầu kỳ (VND)
  disbursedAmount: number; // Tiền thực giao cho khách = faceAmount - interestCut
  dailyAmount: number; // Tiền thu mỗi ngày (VND)
  status: LoanStatus;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export type PaymentKind = 'normal' | 'multi' | 'partial' | 'deferred';

export interface Payment {
  id: string;
  loanId: string;
  collectedDate: string; // YYYY-MM-DD
  amount: number; // VND (>= 0; 0 when deferred)
  kind: PaymentKind;
  note: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface SyncPayload {
  loans: Loan[];
  payments: Payment[];
}

export interface SyncResponse extends SyncPayload {
  serverTime: number;
}
