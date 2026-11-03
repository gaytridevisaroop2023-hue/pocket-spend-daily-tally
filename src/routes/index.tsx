import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Borrowings } from "@/components/borrowings";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Daily Expense Tracker" },
      { name: "description", content: "Track private daily, monthly and yearly expenses, borrowings and repayments." },
      { property: "og:title", content: "Daily Expense Tracker" },
      { property: "og:description", content: "Track private daily, monthly and yearly expenses, borrowings and repayments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Expense = { id: string; title: string; amount: number; category: string; date: string };
const CATS = ["Food", "Transport", "Bills", "Shopping", "Health", "Other"];
const today = (): string => new Date().toISOString().slice(0, 10);
const monthLabel = (m: string) =>
  new Date(m + "-01T00:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const nextMonth = (m: string): string => {
  const [ys, mos] = m.split("-");
  const y = Number(ys ?? 2026);
  const mo = Number(mos ?? 1);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
};

function Index() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return <main className="min-h-screen bg-background" />;
  if (!session) return <AuthForm />;
  return <Tracker key={session.user.id} email={session.user.email ?? ""} />;
}

function AuthForm() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const input = "w-full rounded-md border border-input bg-card px-3 py-2 text-foreground";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg("");
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg(error.message);
    } else {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      setMsg(error ? error.message : "Check your email and click the link to confirm your account.");
    }
    setBusy(false);
  };
  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) setMsg(r.error.message ?? "Google sign-in failed");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-4 rounded-xl border bg-card p-6">
        <h1 className="text-2xl font-bold text-foreground">Daily Expenses</h1>
        <p className="text-sm text-muted-foreground">{mode === "in" ? "Sign in to see your private expenses." : "Create your private account."}</p>
        <button onClick={google} className="w-full rounded-md border border-input py-2 font-medium text-foreground hover:bg-accent">Continue with Google</button>
        <form onSubmit={submit} className="space-y-3">
          <input className={input} type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className={input} type="password" required minLength={6} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button disabled={busy} className="w-full rounded-md bg-primary py-2 font-medium text-primary-foreground hover:bg-primary/90">
            {mode === "in" ? "Sign in" : "Create account"}
          </button>
        </form>
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
        <button onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(""); }} className="text-sm text-primary">
          {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
      </div>
    </main>
  );
}

function Tracker({ email }: { email: string }) {
  const [items, setItems] = useState<Expense[]>([]);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>("Food");
  const [date, setDate] = useState(today());

  useEffect(() => {
    supabase.from("expenses").select("id,title,amount,category,date").order("created_at", { ascending: false }).then(({ data }) => {
      if (data) setItems(data.map((d) => ({ ...d, amount: Number(d.amount) })));
    });
  }, []);

  const dayItems = items.filter((i) => i.date === date);
  const dayTotal = dayItems.reduce((s, i) => s + i.amount, 0);
  const monthTotal = items.filter((i) => i.date.slice(0, 7) === date.slice(0, 7)).reduce((s, i) => s + i.amount, 0);
  const yearTotal = items.filter((i) => i.date.slice(0, 4) === date.slice(0, 4)).reduce((s, i) => s + i.amount, 0);
  const byCat = useMemo(() => CATS.map((c) => ({ c, t: dayItems.filter((i) => i.category === c).reduce((s, i) => s + i.amount, 0) })).filter((x) => x.t > 0), [dayItems]);

  const allMonths = useMemo(() => {
    const months: string[] = [];
    if (items.length > 0) {
      const first = (items.map((i) => i.date).sort()[0] ?? date).slice(0, 7);
      let cur = first < date.slice(0, 7) ? first : date.slice(0, 7);
      const last = today().slice(0, 7) > date.slice(0, 7) ? today().slice(0, 7) : date.slice(0, 7);
      while (cur <= last) {
        months.push(cur);
        cur = nextMonth(cur);
      }
    } else {
      months.push(today().slice(0, 7));
    }
    if (!months.includes(date.slice(0, 7))) months.push(date.slice(0, 7));
    return months.sort((a, b) => b.localeCompare(a));
  }, [items, date]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const a = parseFloat(amount);
    if (!title.trim() || !(a > 0)) return;
    const { data, error } = await supabase.from("expenses").insert({ title: title.trim(), amount: a, category, date }).select("id,title,amount,category,date").single();
    if (error || !data) return alert("Could not save. Please try again.");
    setItems([{ ...data, amount: Number(data.amount) }, ...items]);
    setTitle(""); setAmount("");
  };
  const remove = async (id: string) => {
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (!error) setItems(items.filter((x) => x.id !== id));
  };
  const signOut = () => supabase.auth.signOut();
  const fmt = (n: number) => "Rs " + n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const input = "w-full rounded-md border border-input bg-card px-3 py-2 text-foreground";

  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <div className="mx-auto max-w-xl space-y-6">
        <header>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-3xl font-bold text-foreground">Daily Expenses</h1>
            <button onClick={signOut} className="rounded-md border border-input px-3 py-1 text-sm text-foreground hover:bg-accent">Sign out</button>
          </div>
          <p className="text-xs text-muted-foreground">Signed in as {email}</p>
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
                <button onClick={() => remove(i.id)} className="text-sm text-destructive">Delete</button>
              </div>
            </li>
          ))}
        </ul>

        <section className="rounded-xl border bg-card p-4">
          <h2 className="text-lg font-semibold text-foreground">What I bought</h2>
          <div className="mt-3 flex items-center justify-between gap-2">
            <select
              className={input}
              value={date.slice(0, 7)}
              onChange={(e) => setDate(e.target.value + "-01")}
            >
              {allMonths.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </select>
            <span className="whitespace-nowrap font-semibold text-primary">{fmt(monthTotal)}</span>
          </div>
          {(() => {
            const monthItems = items.filter((i) => i.date.slice(0, 7) === date.slice(0, 7));
            const days = [...new Set(monthItems.map((i) => i.date))].sort((a, b) => b.localeCompare(a));
            if (days.length === 0) return <p className="mt-3 text-muted-foreground">No expenses this month yet.</p>;
            return (
              <ul className="mt-1 divide-y divide-border">
                {days.map((d) => {
                  const list = monthItems.filter((i) => i.date === d);
                  const t = list.reduce((s, i) => s + i.amount, 0);
                  return (
                    <li key={d} className="py-2">
                      <button onClick={() => setDate(d)} className={`flex w-full justify-between text-left ${d === date ? "font-semibold text-primary" : "font-medium text-foreground"}`}>
                        <span>{new Date(d + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}</span>
                        <span>{fmt(t)}</span>
                      </button>
                      <ul className="mt-1 space-y-0.5 pl-3">
                        {list.map((i) => (
                          <li key={i.id} className="flex justify-between text-sm text-muted-foreground">
                            <span>{i.title} <span className="text-xs">· {i.category}</span></span>
                            <span>{fmt(i.amount)}</span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
                <li className="flex justify-between pt-3 font-bold text-foreground">
                  <span>Month total</span><span>{fmt(monthTotal)}</span>
                </li>
              </ul>
            );
          })()}

          <div className="mt-4 border-t border-border pt-3">
            <p className="mb-2 text-sm font-medium text-foreground">All months</p>
            <ul className="space-y-1">
              {allMonths.map((m) => {
                const t = items.filter((i) => i.date.startsWith(m)).reduce((s, i) => s + i.amount, 0);
                return (
                  <li key={m}>
                    <button
                      onClick={() => setDate(m + "-01")}
                      className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left ${m === date.slice(0, 7) ? "bg-secondary font-semibold text-secondary-foreground" : "text-foreground hover:bg-accent"}`}
                    >
                      <span>{monthLabel(m)}</span>
                      <span>{fmt(t)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
        <Borrowings />
      </div>
    </main>
  );
}
