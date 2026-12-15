import { describe, expect, it } from "vitest";
import {
  budgetProgress,
  calculateOverview,
  categoryTotals,
  filterTransactions,
  spendingSeries,
  type FinanceTransaction,
} from "../lib/finance";

const transactions: FinanceTransaction[] = [
  { id: "salary", title: "Monthly salary", amount: 4000, category: "Salary", date: "2026-12-10", kind: "income" },
  { id: "lunch", title: "Lunch", amount: 50, category: "Food", date: "2026-12-15", kind: "expense" },
  { id: "rent", title: "Rent", amount: 1300, category: "Bills", date: "2026-12-11", kind: "expense" },
  { id: "old-income", title: "November salary", amount: 1200, category: "Salary", date: "2026-11-10", kind: "income" },
  { id: "old-cost", title: "November rent", amount: 2000, category: "Bills", date: "2026-11-11", kind: "expense" },
];

describe("personal finance calculations", () => {
  it("calculates monthly income, expenses, savings, all-time balance, and day totals", () => {
    expect(calculateOverview(transactions, "2026-12", "2026-12-15")).toEqual({
      monthIncome: 4000,
      monthExpenses: 1350,
      monthlySavings: 2650,
      savingsRate: 66.25,
      allTimeBalance: 1850,
      dayExpenses: 50,
      yearExpenses: 3350,
    });
  });

  it("totals only current-month expenses by category in descending order", () => {
    expect(categoryTotals(transactions, "2026-12")).toEqual([
      { category: "Bills", amount: 1300 },
      { category: "Food", amount: 50 },
    ]);
  });

  it("builds a seven-day spending chart ending on the chosen date", () => {
    const series = spendingSeries(transactions, "weekly", "2026-12", "2026-12-15");
    expect(series).toHaveLength(7);
    expect(series[6]).toMatchObject({ date: "2026-12-15", amount: 50 });
  });

  it("builds a daily series for every day in the selected month", () => {
    const series = spendingSeries(transactions, "monthly", "2026-12", "2026-12-15");
    expect(series).toHaveLength(31);
    expect(series[10]).toMatchObject({ date: "2026-12-11", amount: 1300 });
  });

  it("searches and filters transactions by type, category, and month", () => {
    expect(filterTransactions(transactions, { search: "rent", kind: "expense", category: "Bills", month: "2026-12" }).map((row) => row.id)).toEqual(["rent"]);
  });

  it("shows budget use as a whole percent capped at the budget limit", () => {
    expect(budgetProgress(30, 100)).toBe(30);
    expect(budgetProgress(140, 100)).toBe(100);
    expect(budgetProgress(30, 0)).toBe(0);
  });
});