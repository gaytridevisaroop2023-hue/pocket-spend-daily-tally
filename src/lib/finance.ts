export type TransactionKind = "expense" | "income";

export type FinanceTransaction = {
  id: string;
  title: string;
  amount: number;
  category: string;
  date: string;
  kind: TransactionKind;
};

export type ChartPeriod = "weekly" | "monthly";

export const EXPENSE_CATEGORIES = ["Food", "Transport", "Bills", "Shopping", "Health", "Other"] as const;
export const INCOME_CATEGORIES = ["Salary", "Freelance", "Investment", "Other"] as const;

export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function sumTransactions(rows: FinanceTransaction[], kind?: TransactionKind) {
  return roundMoney(rows.filter((row) => kind === undefined || row.kind === kind).reduce((sum, row) => sum + row.amount, 0));
}

export function calculateOverview(rows: FinanceTransaction[], month: string, day: string) {
  const monthRows = rows.filter((row) => row.date.startsWith(month));
  const monthIncome = sumTransactions(monthRows, "income");
  const monthExpenses = sumTransactions(monthRows, "expense");
  const monthlySavings = roundMoney(monthIncome - monthExpenses);
  const allTimeBalance = roundMoney(sumTransactions(rows, "income") - sumTransactions(rows, "expense"));
  const yearExpenses = sumTransactions(rows.filter((row) => row.date.startsWith(day.slice(0, 4))), "expense");

  return {
    monthIncome,
    monthExpenses,
    monthlySavings,
    savingsRate: monthIncome > 0 ? roundMoney((monthlySavings / monthIncome) * 100) : 0,
    allTimeBalance,
    dayExpenses: sumTransactions(rows.filter((row) => row.date === day), "expense"),
    yearExpenses,
  };
}

export function categoryTotals(rows: FinanceTransaction[], month: string) {
  const totals = new Map<string, number>();
  rows.forEach((row) => {
    if (row.kind === "expense" && row.date.startsWith(month)) {
      totals.set(row.category, roundMoney((totals.get(row.category) ?? 0) + row.amount));
    }
  });
  return Array.from(totals, ([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
}

function localDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function spendingSeries(rows: FinanceTransaction[], period: ChartPeriod, month: string, focusDate: string) {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  const focusParts = focusDate.split("-").map(Number);
  const focus = new Date(focusParts[0] ?? year, (focusParts[1] ?? monthNumber) - 1, focusParts[2] ?? 1);
  const start = new Date(year, monthNumber - 1, 1);
  const count = period === "weekly" ? 7 : new Date(year, monthNumber, 0).getDate();
  if (period === "weekly") start.setTime(focus.getTime());
  if (period === "weekly") start.setDate(start.getDate() - 6);

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    const key = localDateString(date);
    const amount = sumTransactions(rows.filter((row) => row.date === key), "expense");
    return {
      date: key,
      label: date.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      amount,
    };
  });
}

export function filterTransactions(
  rows: FinanceTransaction[],
  filters: { search: string; kind: "all" | TransactionKind; category: string; month: string },
) {
  const search = filters.search.trim().toLocaleLowerCase();
  return rows.filter((row) => {
    const matchesSearch = !search || `${row.title} ${row.category} ${row.amount}`.toLocaleLowerCase().includes(search);
    return matchesSearch
      && (filters.kind === "all" || row.kind === filters.kind)
      && (filters.category === "all" || row.category === filters.category)
      && (filters.month === "all" || row.date.startsWith(filters.month));
  });
}

export function budgetProgress(spent: number, budget: number) {
  if (!Number.isFinite(spent) || !Number.isFinite(budget) || budget <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((spent / budget) * 100)));
}