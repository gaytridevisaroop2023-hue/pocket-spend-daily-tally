import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Daily Expense Tracker" },
      { name: "description", content: "Track and total your daily expenses quickly." },
      { property: "og:title", content: "Daily Expense Tracker" },
      { property: "og:description", content: "Track and total your daily expenses quickly." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Expense = { id: string; title: string; amount: number; category: string; date: string };
const CATS = ["Food", "Transport", "Bills", "Shopping", "Health", "Other"];
const today = (): string => new Date().toISOString().slice(0, 10);

function Index() {
  const [items, setItems] = useState<Expense[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>("Food");
  const [date, setDate] = useState(today());

  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem("expenses") || "[]")); } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem("expenses", JSON.stringify(items)); }, [items, loaded]);

  const dayItems = items.filter((i) => i.date === date);
  const dayTotal = dayItems.reduce((s, i) => s + i.amount, 0);
  const monthTotal = items.filter((i) => i.date.slice(0, 7) === date.slice(0, 7)).reduce((s, i) => s + i.amount, 0);
  const yearTotal = items.filter((i) => i.date.slice(0, 4) === date.slice(0, 4)).reduce((s, i) => s + i.amount, 0);
  const byCat = useMemo(() => CATS.map((c) => ({ c, t: dayItems.filter((i) => i.category === c).reduce((s, i) => s + i.amount, 0) })).filter((x) => x.t > 0), [dayItems]);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const a = parseFloat(amount);
    if (!title.trim() || !(a > 0)) return;
    setItems([{ id: crypto.randomUUID(), title: title.trim(), amount: a, category, date }, ...items]);
    setTitle(""); setAmount("");
  };
  const fmt = (n: number) => "Rs " + n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const input = "w-full rounded-md border border-input bg-card px-3 py-2 text-foreground";

  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-xl space-y-6">
        <header>
          <h1 className="text-3xl font-bold text-foreground">Daily Expenses</h1>
          <p className="text-muted-foreground">Add what you spend and see your totals.</p>
          <p className="mt-3 text-lg font-semibold text-primary">
            {new Date(date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
        </header>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-primary p-4 text-primary-foreground">
            <p className="text-sm opacity-80">Total for this day</p>
            <p className="text-2xl font-bold">{fmt(dayTotal)}</p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">This month</p>
            <p className="text-2xl font-bold text-foreground">{fmt(monthTotal)}</p>
          </div>
          <div className="col-span-2 rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">Whole year {date.slice(0, 4)}</p>
            <p className="text-2xl font-bold text-foreground">{fmt(yearTotal)}</p>
            <ul className="mt-3 grid grid-cols-3 gap-2 text-sm">
              {Array.from({ length: 12 }, (_, m) => {
                const key = `${date.slice(0, 4)}-${String(m + 1).padStart(2, "0")}`;
                const t = items.filter((i) => i.date.startsWith(key)).reduce((s, i) => s + i.amount, 0);
                return (
                  <li key={key} className={`rounded-md bg-secondary px-2 py-1 text-secondary-foreground ${key === date.slice(0, 7) ? "ring-2 ring-primary" : ""}`}>
                    <span className="block text-xs text-muted-foreground">{new Date(key + "-01T00:00:00").toLocaleDateString("en-GB", { month: "short" })}</span>
                    {fmt(t)}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <form onSubmit={add} className="space-y-3 rounded-xl border bg-card p-4">
          <input className={input} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <input className={input} placeholder="What did you buy?" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="flex gap-2">
            <input className={input} type="number" step="0.01" placeholder="Amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
            <select className={input} value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <button className="w-full rounded-md bg-primary py-2 font-medium text-primary-foreground hover:bg-primary/90">Add expense</button>
        </form>

        {byCat.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {byCat.map((x) => <span key={x.c} className="rounded-full bg-secondary px-3 py-1 text-sm text-secondary-foreground">{x.c}: {fmt(x.t)}</span>)}
          </div>
        )}

        <ul className="space-y-2">
          {dayItems.length === 0 && <li className="text-center text-muted-foreground">No expenses for this day yet.</li>}
          {dayItems.map((i) => (
            <li key={i.id} className="flex items-center justify-between rounded-lg border bg-card px-4 py-3">
              <div>
                <p className="font-medium text-foreground">{i.title}</p>
                <p className="text-xs text-muted-foreground">{i.category}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold text-foreground">{fmt(i.amount)}</span>
                <button onClick={() => setItems(items.filter((x) => x.id !== i.id))} className="text-sm text-destructive">Delete</button>
              </div>
            </li>
          ))}
        </ul>

        <section className="rounded-xl border bg-card p-4">
          <h2 className="mb-3 text-lg font-semibold text-foreground">
            Every day in {new Date(date + "T00:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
          </h2>
          {(() => {
            const days = Object.entries(
              items.filter((i) => i.date.slice(0, 7) === date.slice(0, 7))
                .reduce<Record<string, number>>((m, i) => { m[i.date] = (m[i.date] || 0) + i.amount; return m; }, {}),
            ).sort((a, b) => b[0].localeCompare(a[0]));
            if (days.length === 0) return <p className="text-muted-foreground">No expenses this month yet.</p>;
            return (
              <ul className="divide-y divide-border">
                {days.map(([d, t]) => (
                  <li key={d}>
                    <button onClick={() => setDate(d)} className={`flex w-full justify-between py-2 text-left ${d === date ? "font-semibold text-primary" : "text-foreground"}`}>
                      <span>{new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}</span>
                      <span>{fmt(t)}</span>
                    </button>
                  </li>
                ))}
                <li className="flex justify-between pt-3 font-bold text-foreground">
                  <span>Month total</span><span>{fmt(monthTotal)}</span>
                </li>
              </ul>
            );
          })()}
        </section>
      </div>
    </main>
  );
}
