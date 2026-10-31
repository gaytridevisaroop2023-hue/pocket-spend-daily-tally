export type Borrowing = { id: string; person: string; direction: string; amount: number; date: string };
export type BorrowingReturn = { id: string; borrowing_id: string; amount: number; date: string };

export function remainingBalance(loan: Borrowing, returns: BorrowingReturn[]) {
  return Math.round((loan.amount - returns.filter((r) => r.borrowing_id === loan.id).reduce((sum, r) => sum + r.amount, 0)) * 100) / 100;
}

export function validReturn(amount: number, balance: number) {
  return Number.isFinite(amount) && amount > 0 && amount <= balance && Math.abs(amount * 100 - Math.round(amount * 100)) < 0.000001;
}