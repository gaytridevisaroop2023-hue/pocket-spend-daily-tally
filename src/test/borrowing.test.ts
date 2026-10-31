import { describe, expect, it } from "vitest";
import { remainingBalance, validReturn } from "../lib/borrowing";

describe("borrowing and returns", () => {
  const loan = { id: "one", person: "Test person", direction: "borrowed", amount: 100, date: "2026-10-31" };
  it("deducts partial returns from the matching borrowing only", () => {
    expect(remainingBalance(loan, [{ id: "r", borrowing_id: "one", amount: 40, date: "2026-10-31" }, { id: "other", borrowing_id: "two", amount: 50, date: "2026-10-31" }])).toBe(60);
  });
  it("marks a fully returned borrowing as zero remaining", () => {
    expect(remainingBalance(loan, [{ id: "r", borrowing_id: "one", amount: 100, date: "2026-10-31" }])).toBe(0);
  });
  it("rejects returns larger than the outstanding balance", () => {
    expect(validReturn(61, 60)).toBe(false);
    expect(validReturn(60, 60)).toBe(true);
  });
  it("rejects zero, negative and fractional-paisa returns", () => {
    expect(validReturn(0, 100)).toBe(false);
    expect(validReturn(-1, 100)).toBe(false);
    expect(validReturn(1.001, 100)).toBe(false);
  });
});