import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CreditCard,
  LayoutDashboard,
  ListFilter,
  LoaderCircle,
  Moon,
  Pencil,
  Plus,
  Search,
  Sun,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Borrowings } from "@/components/borrowings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  budgetProgress,
  calculateOverview,
  categoryTotals,
  filterTransactions,
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  spendingSeries,
  type ChartPeriod,
  type FinanceTransaction,
  type TransactionKind,
} from "@/lib/finance";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search["q"] === "string" ? search["q"] : "",
    kind: typeof search["kind"] === "string" ? search["kind"] : "all",
    category: typeof search["category"] === "string" ? search["category"] : "all",
    month: typeof search["month"] === "string" ? search["month"] : "all",
  }),
  head: () => ({
    meta: [
      { title: "Pocket Spend | Personal Finance" },
      { name: "description", content: "A private, clear view of your income, expenses, budgets and borrowing." },
      { property: "og:title", content: "Pocket Spend | Personal Finance" },
      { property: "og:description", content: "A private, clear view of your income, expenses, budgets and borrowing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Budget = { id: string; amount: number; budget_month: string };
type SearchFilters = { q: string; kind: string; category: string; month: string };
type TransactionDraft = { title: string; amount: string; category: string; date: string };
const today = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const monthLabel = (m: string) =>
  new Date(m + "-01T00:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const nextMonth = (m: string): string => {
  const [ys, mos] = m.split("-");
  const y = Number(ys ?? 2026);
  const mo = Number(mos ?? 1);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
};
const formatMoney = (value: number) => "Rs " + value.toLocaleString(undefined, { maximumFractionDigits: 2 });
const dateLabel = (value: string) => new Date(value + "T00:00:00").toLocaleDateString("en-GB", {
  weekday: "long", day: "numeric", month: "long", year: "numeric",
});
const inputClass = "h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-hidden transition focus-visible:ring-2 focus-visible:ring-ring";
const chartColors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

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
  const navigate = Route.useNavigate();
  const filters = Route.useSearch();
  const [items, setItems] = useState<FinanceTransaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>("weekly");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [budgetDraft, setBudgetDraft] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<FinanceTransaction | null>(null);
  const [draftKind, setDraftKind] = useState<TransactionKind>("expense");
  const [draft, setDraft] = useState<TransactionDraft>({ title: "", amount: "", category: "Food", date: "" });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const currentDate = today();
    setSelectedDate(currentDate);
    setSelectedMonth(currentDate.slice(0, 7));
    const savedTheme = window.localStorage.getItem("pocket-spend-theme");
    const initialTheme = savedTheme === "dark" ? "dark" : "light";
    setTheme(initialTheme);
    document.documentElement.classList.toggle("dark", initialTheme === "dark");
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const allTransactions: FinanceTransaction[] = [];
      let offset = 0;
      const pageSize = 500;
      while (true) {
        const { data, error: transactionError } = await supabase
          .from("expenses")
          .select("id,title,amount,category,date,kind")
          .order("date", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (transactionError) throw transactionError;
        const page = data ?? [];
        allTransactions.push(...page.map((row) => ({ ...row, amount: Number(row.amount), kind: row.kind === "income" ? "income" as const : "expense" as const })));
        if (page.length < pageSize) break;
        offset += pageSize;
      }
      const { data: budgetData, error: budgetError } = await supabase
        .from("monthly_budgets")
        .select("id,amount,budget_month")
        .order("budget_month", { ascending: false });
      if (budgetError) throw budgetError;
      setItems(allTransactions);
      setBudgets((budgetData ?? []).map((budget) => ({ ...budget, amount: Number(budget.amount) })));
    } catch {
      setError("Your finance records could not be loaded. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const activeMonth = selectedMonth || today().slice(0, 7);
  const activeDate = selectedDate || today();
  const overview = useMemo(() => calculateOverview(items, activeMonth, activeDate), [items, activeMonth, activeDate]);
  const dayItems = useMemo(() => items.filter((item) => item.date === activeDate && item.kind === "expense"), [items, activeDate]);
  const dayCategories = useMemo(() => categoryTotals(dayItems, activeMonth), [dayItems, activeMonth]);
  const monthlyCategories = useMemo(() => categoryTotals(items, activeMonth), [items, activeMonth]);
  const chartData = useMemo(() => spendingSeries(items, chartPeriod, activeMonth, activeDate), [items, chartPeriod, activeMonth, activeDate]);
  const filteredItems = useMemo(() => filterTransactions(items, {
    search: filters.q,
    kind: filters.kind === "income" || filters.kind === "expense" ? filters.kind : "all",
    category: filters.category,
    month: filters.month,
  }), [items, filters]);
  const allCategories = useMemo(() => [...new Set(items.map((item) => item.category))].sort(), [items]);
  const allMonths = useMemo(() => {
    const months = new Set(items.map((item) => item.date.slice(0, 7)));
    months.add(activeMonth);
    months.add(today().slice(0, 7));
    const sorted = [...months].sort((a, b) => a.localeCompare(b));
    const first = sorted[0] ?? activeMonth;
    const range: string[] = [];
    for (let month = first; month <= activeMonth; month = nextMonth(month)) range.push(month);
    return range.sort((a, b) => b.localeCompare(a));
  }, [items, activeMonth]);
  const currentBudget = budgets.find((budget) => budget.budget_month.slice(0, 7) === activeMonth);
  const budgetPercent = currentBudget ? budgetProgress(overview.monthExpenses, currentBudget.amount) : 0;
  const maxChartValue = Math.max(...chartData.map((point) => point.amount), 1);

  function updateFilters(next: Partial<SearchFilters>) {
    void navigate({ to: "/", search: (previous) => ({ ...previous, ...next }), replace: true });
  }

  function changeDate(value: string) {
    if (!value) return;
    setSelectedDate(value);
    setSelectedMonth(value.slice(0, 7));
  }

  function changeMonth(value: string) {
    if (!value) return;
    setSelectedMonth(value);
    setSelectedDate(`${value}-${String(Math.min(Number(activeDate.slice(8, 10)) || 1, new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)), 0).getDate())).padStart(2, "0")}`);
  }

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    window.localStorage.setItem("pocket-spend-theme", nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
  }

  function openNewTransaction(kind: TransactionKind) {
    setEditing(null);
    setDraftKind(kind);
    setDraft({ title: "", amount: "", category: kind === "income" ? "Salary" : "Food", date: activeDate });
    setFormError("");
    setDialogOpen(true);
  }

  function openEditTransaction(item: FinanceTransaction) {
    setEditing(item);
    setDraftKind(item.kind);
    setDraft({ title: item.title, amount: String(item.amount), category: item.category, date: item.date });
    setFormError("");
    setDialogOpen(true);
  }

  async function saveTransaction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = draft.title.trim();
    const numericAmount = Number(draft.amount);
    if (!cleanTitle || cleanTitle.length > 150) { setFormError("Enter a description between 1 and 150 characters."); return; }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || Math.round(numericAmount * 100) !== numericAmount * 100) { setFormError("Enter an amount greater than zero with up to two decimal places."); return; }
    if (!draft.date || !/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) { setFormError("Choose a valid transaction date."); return; }
    setSaving(true);
    setFormError("");
    const values = { title: cleanTitle, amount: numericAmount, category: draft.category, date: draft.date, kind: draftKind };
    try {
      const result = editing
        ? await supabase.from("expenses").update(values).eq("id", editing.id).select("id,title,amount,category,date,kind").single()
        : await supabase.from("expenses").insert(values).select("id,title,amount,category,date,kind").single();
      if (result.error || !result.data) { setFormError("This transaction could not be saved. Please try again."); return; }
      const saved = { ...result.data, amount: Number(result.data.amount), kind: result.data.kind === "income" ? "income" as const : "expense" as const };
      setItems((current) => editing
        ? current.map((item) => item.id === saved.id ? saved : item).sort((a, b) => b.date.localeCompare(a.date))
        : [saved, ...current].sort((a, b) => b.date.localeCompare(a.date)));
      setDialogOpen(false);
    } catch {
      setFormError("This transaction could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function removeTransaction(item: FinanceTransaction) {
    if (!window.confirm(`Delete “${item.title}” from your transaction history?`)) return;
    setError("");
    const { error: deleteError } = await supabase.from("expenses").delete().eq("id", item.id);
    if (deleteError) { setError("This transaction could not be deleted. Please try again."); return; }
    setItems((current) => current.filter((entry) => entry.id !== item.id));
  }

  async function saveBudget(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(budgetDraft);
    if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) {
      setError("Enter a monthly budget greater than zero with up to two decimal places.");
      return;
    }
    setBudgetSaving(true);
    setError("");
    const { data, error: saveError } = await supabase.from("monthly_budgets")
      .upsert({ amount, budget_month: `${activeMonth}-01` }, { onConflict: "user_id,budget_month" })
      .select("id,amount,budget_month").single();
    if (saveError || !data) setError("Your monthly budget could not be saved. Please try again.");
    else {
      const saved = { ...data, amount: Number(data.amount) };
      setBudgets((current) => [...current.filter((budget) => budget.id !== saved.id && budget.budget_month !== saved.budget_month), saved]);
      setBudgetDraft("");
    }
    setBudgetSaving(false);
  }

  const signOut = () => supabase.auth.signOut();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto grid min-h-screen max-w-[1600px] lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="hidden border-r border-border bg-card/60 px-5 py-7 lg:flex lg:flex-col">
          <a href="#overview" className="flex items-center gap-3 px-2 text-lg font-bold tracking-tight text-foreground">
            <span className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground"><Wallet className="size-5" /></span>
            <span>Pocket Spend<span className="block text-[11px] font-medium tracking-wide text-muted-foreground">PERSONAL FINANCE</span></span>
          </a>
          <nav className="mt-10 space-y-1 text-sm" aria-label="Main navigation">
            <a href="#overview" className="flex items-center gap-3 rounded-xl bg-primary/10 px-3 py-2.5 font-semibold text-primary"><LayoutDashboard className="size-4" />Overview</a>
            <a href="#transactions" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-muted-foreground transition hover:bg-accent hover:text-foreground"><ArrowLeftRight className="size-4" />Transactions</a>
            <a href="#budget" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-muted-foreground transition hover:bg-accent hover:text-foreground"><CreditCard className="size-4" />Budgets</a>
            <a href="#history" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-muted-foreground transition hover:bg-accent hover:text-foreground"><CalendarDays className="size-4" />History</a>
            <a href="#borrowings" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-muted-foreground transition hover:bg-accent hover:text-foreground"><ArrowUpRight className="size-4" />Borrow & return</a>
          </nav>
          <div className="mt-auto rounded-2xl border border-border bg-background p-4">
            <div className="flex items-center gap-2 text-sm font-semibold"><CircleHelp className="size-4 text-primary" />Your data stays private</div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Only you can see your saved transactions and monthly budgets.</p>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur-md">
            <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3 px-4 py-3 sm:px-7 lg:px-10">
              <a href="#overview" className="flex min-w-0 items-center gap-2.5 lg:hidden">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><Wallet className="size-5" /></span>
                <span className="truncate text-base font-bold">Pocket Spend</span>
              </a>
              <div className="hidden min-w-0 lg:block">
                <p className="truncate text-sm font-medium">Signed in as {email}</p>
                <p className="text-xs text-muted-foreground">Your personal finance overview</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button variant="outline" size="icon" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={toggleTheme}>
                  {theme === "dark" ? <Sun /> : <Moon />}
                </Button>
                <Button variant="outline" onClick={signOut}>Sign out</Button>
              </div>
            </div>
            <nav className="flex gap-2 overflow-x-auto px-4 pb-3 text-xs lg:hidden" aria-label="Mobile navigation">
              {[["#overview", "Overview"], ["#transactions", "Transactions"], ["#budget", "Budgets"], ["#history", "History"], ["#borrowings", "Borrow & return"]].map(([href, label]) => (
                <a key={href} href={href} className="shrink-0 rounded-full border border-border px-3 py-1.5 text-muted-foreground">{label}</a>
              ))}
            </nav>
          </header>

          <div className="mx-auto max-w-[1320px] space-y-6 px-4 py-7 sm:px-7 sm:py-9 lg:px-10 lg:py-10">
            <section id="overview" className="scroll-mt-32">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-primary">{dateLabel(activeDate)}</p>
                  <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Your money, in focus.</h1>
                  <p className="mt-1 text-sm text-muted-foreground">A clear picture of where it comes from and where it goes.</p>
                </div>
                <label className="hidden shrink-0 items-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-sm sm:flex">
                  <CalendarDays className="size-4 text-muted-foreground" />
                  <input aria-label="Choose dashboard month" type="month" className="min-w-0 bg-transparent text-foreground outline-hidden" value={activeMonth} onChange={(event) => changeMonth(event.target.value)} />
                </label>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 sm:hidden">
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-sm">
                  <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                  <input aria-label="Choose dashboard month" type="month" className="min-w-0 flex-1 bg-transparent text-foreground outline-hidden" value={activeMonth} onChange={(event) => changeMonth(event.target.value)} />
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-input bg-card px-3 py-2 text-sm">
                  <span className="sr-only">Choose day</span>
                  <input aria-label="Choose dashboard day" type="date" className="w-32 bg-transparent text-foreground outline-hidden" value={activeDate} onChange={(event) => changeDate(event.target.value)} />
                </label>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <SummaryCard title="Income this month" value={overview.monthIncome} note={monthLabel(activeMonth)} icon={<TrendingUp />} tone="income" />
                <SummaryCard title="Expenses this month" value={overview.monthExpenses} note={`${formatMoney(overview.dayExpenses)} spent today`} icon={<TrendingDown />} tone="expense" />
                <SummaryCard title="All-time balance" value={overview.allTimeBalance} note="Income minus expenses" icon={<Wallet />} tone="balance" />
                <SummaryCard title="Saved this month" value={overview.monthlySavings} note={`${overview.savingsRate}% of income kept`} icon={<Banknote />} tone="savings" />
              </div>
            </section>

            {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"><span>{error}</span><Button variant="outline" size="sm" onClick={() => void loadData()}>Try again</Button></div>}
            {loading ? <div role="status" className="flex items-center gap-3 rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Loading your private finance records…</div> : <>
              <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]" aria-label="Spending insights">
                <Card className="overflow-hidden rounded-2xl border-border shadow-sm">
                  <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 px-5 pb-0 pt-5 sm:px-6 sm:pt-6">
                    <div><CardTitle className="text-base">Spending overview</CardTitle><p className="mt-1 text-xs text-muted-foreground">Daily expense activity · {chartPeriod === "weekly" ? "7 days" : monthLabel(activeMonth)}</p></div>
                    <div className="flex shrink-0 rounded-lg bg-muted p-1" role="group" aria-label="Spending chart period">
                      {(["weekly", "monthly"] as const).map((period) => <button key={period} type="button" aria-pressed={chartPeriod === period} onClick={() => setChartPeriod(period)} className={`rounded-md px-2.5 py-1.5 text-xs font-medium capitalize transition ${chartPeriod === period ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{period}</button>)}
                    </div>
                  </CardHeader>
                  <CardContent className="px-2 pb-4 pt-5 sm:px-4">
                    <div className="h-[240px] w-full" role="img" aria-label={`${chartPeriod} expenses chart`}>
                      <ResponsiveContainer width="100%" height="100%">
                        {chartPeriod === "weekly" ? <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                          <defs><linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} /><stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} /></linearGradient></defs>
                          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 5" />
                          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} minTickGap={16} />
                          <YAxis axisLine={false} tickLine={false} width={54} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={(value: number) => value === 0 ? "0" : `${Math.round(value / 1000)}k`} />
                          <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--popover-foreground)" }} formatter={(value) => [formatMoney(Number(value)), "Expenses"]} />
                          <Area type="monotone" dataKey="amount" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#spendFill)" activeDot={{ r: 5, fill: "var(--chart-1)" }} />
                        </AreaChart> : <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 5" />
                          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} interval="preserveStartEnd" minTickGap={12} />
                          <YAxis axisLine={false} tickLine={false} width={52} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} tickFormatter={(value: number) => value === 0 ? "0" : `${Math.round(value / 1000)}k`} />
                          <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--popover-foreground)" }} formatter={(value) => [formatMoney(Number(value)), "Expenses"]} />
                          <Bar dataKey="amount" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                        </BarChart>}
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 flex items-center justify-between px-3 text-xs text-muted-foreground"><span>Peak day</span><strong className="font-semibold text-foreground">{formatMoney(maxChartValue)}</strong></div>
                  </CardContent>
                </Card>

                <Card className="rounded-2xl border-border shadow-sm">
                  <CardHeader className="px-5 pb-3 pt-5 sm:px-6 sm:pt-6"><CardTitle className="text-base">Where it goes</CardTitle><p className="mt-1 text-xs text-muted-foreground">Category breakdown · {monthLabel(activeMonth)}</p></CardHeader>
                  <CardContent className="px-5 pb-5 sm:px-6">
                    {monthlyCategories.length === 0 ? <EmptyState icon={<Tag />} title="Nothing to break down yet" detail="Add an expense to see your spending categories here." /> : <ul className="space-y-4">
                      {monthlyCategories.slice(0, 6).map((entry, index) => {
                        const percent = overview.monthExpenses ? Math.round(entry.amount / overview.monthExpenses * 100) : 0;
                        const color = chartColors[index % chartColors.length] ?? "var(--primary)";
                        return <li key={entry.category}>
                          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm"><span className="flex min-w-0 items-center gap-2 font-medium"><span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />{entry.category}</span><span className="shrink-0 text-right font-semibold tabular-nums">{formatMoney(entry.amount)} <span className="font-normal text-muted-foreground">{percent}%</span></span></div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: color }} /></div>
                        </li>;
                      })}
                    </ul>}
                    <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-sm"><span className="text-muted-foreground">Total expenses</span><strong>{formatMoney(overview.monthExpenses)}</strong></div>
                  </CardContent>
                </Card>
              </section>

              <section id="budget" className="scroll-mt-28">
                <Card className="rounded-2xl border-border shadow-sm">
                  <CardContent className="grid gap-5 p-5 sm:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)] sm:items-center sm:p-6">
                    <div>
                      <div className="flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-foreground"><CreditCard className="size-4" /></span><div><h2 className="text-base font-semibold">Monthly spending budget</h2><p className="text-xs text-muted-foreground">{monthLabel(activeMonth)}</p></div></div>
                      {currentBudget ? <div className="mt-5 space-y-2"><div className="flex flex-wrap items-baseline justify-between gap-2 text-sm"><span><strong>{formatMoney(overview.monthExpenses)}</strong><span className="text-muted-foreground"> spent of {formatMoney(currentBudget.amount)}</span></span><strong className={budgetPercent >= 100 ? "text-destructive" : "text-primary"}>{budgetPercent}%</strong></div><Progress value={budgetPercent} aria-label="Monthly budget used" className={budgetPercent >= 100 ? "[&_[data-slot=progress-indicator]]:bg-destructive" : ""} /><p className="text-xs text-muted-foreground">{overview.monthExpenses > currentBudget.amount ? `${formatMoney(overview.monthExpenses - currentBudget.amount)} over budget` : `${formatMoney(currentBudget.amount - overview.monthExpenses)} remaining`}</p></div> : <p className="mt-4 text-sm text-muted-foreground">Set a limit to keep this month on track.</p>}
                    </div>
                    <form onSubmit={(event) => void saveBudget(event)} className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
                      <label className="min-w-0 flex-1 text-xs font-medium text-muted-foreground">{currentBudget ? "Change this month’s budget" : "Set this month’s budget"}<span className="relative mt-1 block"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">Rs</span><input aria-label="Monthly budget amount" required type="number" min="0.01" max="999999999999.99" step="0.01" className={`${inputClass} pl-10`} placeholder={currentBudget ? String(currentBudget.amount) : "e.g. 25,000"} value={budgetDraft} onChange={(event) => setBudgetDraft(event.target.value)} /></span></label>
                      <Button type="submit" disabled={budgetSaving} className="sm:mb-0">{budgetSaving ? <LoaderCircle className="animate-spin" /> : <Check />}{budgetSaving ? "Saving…" : currentBudget ? "Update budget" : "Save budget"}</Button>
                    </form>
                  </CardContent>
                </Card>
              </section>

              <section id="transactions" className="scroll-mt-28">
                <Card className="overflow-hidden rounded-2xl border-border shadow-sm">
                  <CardHeader className="flex flex-col gap-4 px-5 pb-4 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pt-6">
                    <div><CardTitle className="text-base">Transactions</CardTitle><p className="mt-1 text-xs text-muted-foreground">Search, review and manage your complete history.</p></div>
                    <div className="grid grid-cols-2 gap-2 sm:flex">
                      <Button variant="outline" onClick={() => openNewTransaction("income")}><Plus />Add income</Button>
                      <Button onClick={() => openNewTransaction("expense")}><Plus />Add transaction</Button>
                    </div>
                  </CardHeader>
                  <CardContent className="px-5 pb-5 sm:px-6">
                    <div className="grid gap-2 rounded-xl bg-muted/60 p-3 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_150px_150px_170px]">
                      <label className="relative min-w-0"><span className="sr-only">Search transactions</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input aria-label="Search transactions" className={`${inputClass} pl-9`} placeholder="Search description or category" value={filters.q} onChange={(event) => updateFilters({ q: event.target.value })} /></label>
                      <label className="sr-only" htmlFor="transaction-kind-filter">Transaction type</label><select id="transaction-kind-filter" aria-label="Transaction type" className={inputClass} value={filters.kind} onChange={(event) => updateFilters({ kind: event.target.value })}><option value="all">All types</option><option value="expense">Expenses</option><option value="income">Income</option></select>
                      <label className="sr-only" htmlFor="transaction-category-filter">Transaction category</label><select id="transaction-category-filter" aria-label="Transaction category" className={inputClass} value={filters.category} onChange={(event) => updateFilters({ category: event.target.value })}><option value="all">All categories</option>{allCategories.map((entry) => <option key={entry} value={entry}>{entry}</option>)}</select>
                      <label className="sr-only" htmlFor="transaction-month-filter">Transaction month</label><select id="transaction-month-filter" aria-label="Transaction month" className={inputClass} value={filters.month} onChange={(event) => updateFilters({ month: event.target.value })}><option value="all">All months</option>{allMonths.map((entry) => <option key={entry} value={entry}>{monthLabel(entry)}</option>)}</select>
                    </div>
                    <div className="mt-3 hidden grid-cols-[minmax(0,1fr)_110px_120px_130px_auto] gap-3 px-3 pb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:grid"><span>Description</span><span>Date</span><span>Category</span><span className="text-right">Amount</span><span className="w-[76px] text-right">Actions</span></div>
                    {filteredItems.length === 0 ? <div className="py-8"><EmptyState icon={<ListFilter />} title={items.length ? "No matching transactions" : "Your history starts here"} detail={items.length ? "Try a different search or clear one of the filters." : "Add your first income or expense to see it in this list."} /></div> : <ul className="divide-y divide-border">
                      {filteredItems.map((item) => <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_110px_120px_130px_auto] sm:gap-3 sm:px-3">
                        <div className="flex min-w-0 items-center gap-3"><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${item.kind === "income" ? "bg-[color-mix(in_oklab,var(--chart-2)_14%,transparent)] text-[color:var(--chart-2)]" : "bg-accent text-accent-foreground"}`}>{item.kind === "income" ? <ArrowDownRight className="size-4" /> : <ArrowUpRight className="size-4" />}</span><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.title}</p><p className="text-xs text-muted-foreground sm:hidden">{item.category} · {new Date(item.date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</p></div></div>
                        <span className="hidden text-xs text-muted-foreground sm:block">{new Date(item.date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
                        <span className="hidden text-xs text-muted-foreground sm:block">{item.category}</span>
                        <span className={`text-right text-sm font-semibold tabular-nums ${item.kind === "income" ? "text-[color:var(--chart-2)]" : "text-foreground"}`}>{item.kind === "income" ? "+" : "−"}{formatMoney(item.amount)}</span>
                        <div className="col-span-2 flex justify-end gap-1 sm:col-span-1"><Button variant="ghost" size="icon" aria-label={`Edit ${item.title}`} title="Edit transaction" onClick={() => openEditTransaction(item)}><Pencil /></Button><Button variant="ghost" size="icon" aria-label={`Delete ${item.title}`} title="Delete transaction" onClick={() => void removeTransaction(item)}><Trash2 className="text-destructive" /></Button></div>
                      </li>)}
                    </ul>}
                    <p className="mt-3 text-right text-xs text-muted-foreground">Showing {filteredItems.length} of {items.length} transactions</p>
                  </CardContent>
                </Card>
              </section>

              <section className="grid gap-5 xl:grid-cols-2">
                <Card className="rounded-2xl border-border shadow-sm"><CardHeader className="px-5 pb-3 pt-5 sm:px-6 sm:pt-6"><CardTitle className="text-base">Today’s expenses</CardTitle><p className="mt-1 text-xs text-muted-foreground">{dateLabel(activeDate)}</p></CardHeader><CardContent className="px-5 pb-5 sm:px-6">
                  {dayCategories.length > 0 && <div className="mb-4 flex flex-wrap gap-2">{dayCategories.map((entry) => <span key={entry.category} className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">{entry.category}: {formatMoney(entry.amount)}</span>)}</div>}
                  {dayItems.length === 0 ? <p className="py-3 text-center text-sm text-muted-foreground">No expenses for this day yet.</p> : <ul className="divide-y divide-border">{dayItems.map((item) => <li key={item.id} className="flex min-w-0 items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{item.category}</p></div><span className="shrink-0 text-sm font-semibold">{formatMoney(item.amount)}</span></li>)}</ul>}
                  <label className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">Choose a different day<input aria-label="Choose dashboard day" type="date" className="rounded-lg border border-input bg-background px-2 py-1.5 text-foreground" value={activeDate} onChange={(event) => changeDate(event.target.value)} /></label>
                </CardContent></Card>
                <Card className="rounded-2xl border-border shadow-sm"><CardHeader className="px-5 pb-3 pt-5 sm:px-6 sm:pt-6"><CardTitle className="text-base">Year at a glance</CardTitle><p className="mt-1 text-xs text-muted-foreground">Expense totals · {activeDate.slice(0, 4)}</p></CardHeader><CardContent className="px-5 pb-5 sm:px-6"><p className="text-2xl font-bold tracking-tight">{formatMoney(overview.yearExpenses)}</p><ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">{Array.from({ length: 12 }, (_, index) => {
                    const key = `${activeDate.slice(0, 4)}-${String(index + 1).padStart(2, "0")}`;
                    const total = items.filter((item) => item.kind === "expense" && item.date.startsWith(key)).reduce((sum, item) => sum + item.amount, 0);
                    return <li key={key}><button onClick={() => changeMonth(key)} className={`w-full rounded-xl border px-2 py-2 text-left transition hover:border-primary/40 ${key === activeMonth ? "border-primary/50 bg-accent" : "border-border bg-background"}`}><span className="block text-xs text-muted-foreground">{new Date(key + "-01T00:00:00").toLocaleDateString("en-GB", { month: "short" })}</span><span className="mt-1 block truncate text-xs font-semibold">{formatMoney(total)}</span></button></li>;
                  })}</ul></CardContent></Card>
              </section>

              <section id="history" className="scroll-mt-28"><Card className="rounded-2xl border-border shadow-sm"><CardHeader className="flex flex-col gap-3 px-5 pb-3 pt-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pt-6"><div><CardTitle className="text-base">What I bought</CardTitle><p className="mt-1 text-xs text-muted-foreground">Your original daily and monthly expense history.</p></div><label className="flex items-center gap-2"><span className="sr-only">Choose history month</span><select aria-label="Choose history month" className={`${inputClass} sm:w-56`} value={activeMonth} onChange={(event) => changeMonth(event.target.value)}>{allMonths.map((month) => <option key={month} value={month}>{monthLabel(month)}</option>)}</select></label></CardHeader><CardContent className="px-5 pb-5 sm:px-6"><div className="flex items-center justify-between border-b border-border pb-3 text-sm"><span className="text-muted-foreground">Month expenses</span><strong>{formatMoney(overview.monthExpenses)}</strong></div>
                {(() => {
                  const monthExpenses = items.filter((item) => item.kind === "expense" && item.date.startsWith(activeMonth));
                  const days = [...new Set(monthExpenses.map((item) => item.date))].sort((a, b) => b.localeCompare(a));
                  if (days.length === 0) return <p className="py-5 text-sm text-muted-foreground">No expenses this month yet.</p>;
                  return <ul className="divide-y divide-border">{days.map((day) => {
                    const transactions = monthExpenses.filter((item) => item.date === day);
                    const total = transactions.reduce((sum, item) => sum + item.amount, 0);
                    return <li key={day} className="py-3"><button onClick={() => changeDate(day)} className="flex w-full items-center justify-between gap-3 text-left"><span className={`text-sm ${day === activeDate ? "font-semibold text-primary" : "font-medium"}`}>{new Date(day + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}</span><span className="text-sm font-semibold">{formatMoney(total)}</span></button><ul className="mt-2 space-y-1 pl-3">{transactions.map((item) => <li key={item.id} className="flex min-w-0 justify-between gap-3 text-xs text-muted-foreground"><span className="min-w-0 truncate">{item.title} · {item.category}</span><span className="shrink-0">{formatMoney(item.amount)}</span></li>)}</ul></li>;
                  })}</ul>;
                })()}
                <div className="mt-4 border-t border-border pt-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">All months</p><div className="grid gap-1 sm:grid-cols-2">{allMonths.map((month) => {const total = items.filter((item) => item.kind === "expense" && item.date.startsWith(month)).reduce((sum, item) => sum + item.amount, 0);return <button key={month} onClick={() => changeMonth(month)} className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-accent ${month === activeMonth ? "bg-secondary font-semibold text-secondary-foreground" : "text-foreground"}`}><span>{monthLabel(month)}</span><span>{formatMoney(total)}</span></button>;})}</div></div>
              </CardContent></Card></section>

              <section id="borrowings" className="scroll-mt-28 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6"><Borrowings /></section>
              <footer className="flex flex-col gap-2 border-t border-border pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><span>Pocket Spend · Private by design</span><span>Signed in as {email}</span></footer>
            </>}
          </div>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader><DialogTitle>{editing ? "Edit transaction" : draftKind === "income" ? "Add income" : "Add expense"}</DialogTitle><DialogDescription>{editing ? "Update the details in your private transaction history." : "Add a transaction to your private finance history."}</DialogDescription></DialogHeader>
          <form onSubmit={(event) => void saveTransaction(event)} className="space-y-4">
            <div className="flex rounded-xl bg-muted p-1" role="group" aria-label="Transaction kind"><button type="button" aria-pressed={draftKind === "expense"} onClick={() => {setDraftKind("expense");setDraft((current) => ({...current, category: EXPENSE_CATEGORIES.includes(current.category as typeof EXPENSE_CATEGORIES[number]) ? current.category : "Food"}));}} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${draftKind === "expense" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>Expense</button><button type="button" aria-pressed={draftKind === "income"} onClick={() => {setDraftKind("income");setDraft((current) => ({...current, category: INCOME_CATEGORIES.includes(current.category as typeof INCOME_CATEGORIES[number]) ? current.category : "Salary"}));}} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${draftKind === "income" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>Income</button></div>
            <label className="block text-sm font-medium">Description<input aria-label="Transaction description" required maxLength={150} className={`${inputClass} mt-1.5`} placeholder={draftKind === "expense" ? "e.g. Groceries" : "e.g. Monthly salary"} value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} /></label>
            <label className="block text-sm font-medium">Amount (Rs)<input aria-label="Transaction amount" required type="number" min="0.01" max="999999999999.99" step="0.01" className={`${inputClass} mt-1.5`} placeholder="0.00" value={draft.amount} onChange={(event) => setDraft((current) => ({ ...current, amount: event.target.value }))} /></label>
            <label className="block text-sm font-medium">Category<select aria-label="Transaction category" className={`${inputClass} mt-1.5`} value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}>{(draftKind === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((entry) => <option key={entry} value={entry}>{entry}</option>)}</select></label>
            <label className="block text-sm font-medium">Date<input aria-label="Transaction date" required type="date" className={`${inputClass} mt-1.5`} value={draft.date} onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))} /></label>
            {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
            <DialogFooter><Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? <LoaderCircle className="animate-spin" /> : <Check />}{saving ? "Saving…" : editing ? "Save changes" : "Save transaction"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function SummaryCard({ title, value, note, icon, tone }: { title: string; value: number; note: string; icon: React.ReactNode; tone: "income" | "expense" | "balance" | "savings" }) {
  const iconClass = tone === "income" || tone === "savings" ? "bg-[color-mix(in_oklab,var(--chart-2)_14%,transparent)] text-[color:var(--chart-2)]" : tone === "expense" ? "bg-[color-mix(in_oklab,var(--chart-4)_16%,transparent)] text-[color:var(--chart-4)]" : "bg-accent text-accent-foreground";
  return <Card className="rounded-2xl border-border shadow-sm"><CardContent className="p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-xs font-medium text-muted-foreground sm:text-sm">{title}</p><p className="mt-2 break-words text-xl font-bold tracking-tight sm:text-2xl">{formatMoney(value)}</p></div><span className={`grid size-10 shrink-0 place-items-center rounded-xl ${iconClass}`}>{icon}</span></div><p className="mt-3 truncate text-xs text-muted-foreground">{note}</p></CardContent></Card>;
}

function EmptyState({ icon, title, detail }: { icon: React.ReactNode; title: string; detail: string }) {
  return <div className="mx-auto flex max-w-xs flex-col items-center py-4 text-center"><span className="grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground">{icon}</span><p className="mt-3 text-sm font-semibold">{title}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</p></div>;
}
