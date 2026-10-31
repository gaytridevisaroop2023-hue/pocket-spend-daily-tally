import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { remainingBalance, validReturn, type Borrowing, type BorrowingReturn } from "@/lib/borrowing";

const money = (value: number) => "Rs " + value.toLocaleString(undefined, { maximumFractionDigits: 2 });
const localDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
const displayDate = (date: string) => new Date(date + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const inputClass = "w-full min-w-0 rounded-md border border-input bg-card px-3 py-2 text-foreground";

export function Borrowings() {
  const [loans, setLoans] = useState<Borrowing[]>([]);
  const [returns, setReturns] = useState<BorrowingReturn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [person, setPerson] = useState("");
  const [direction, setDirection] = useState("borrowed");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(localDate);
  const [returnId, setReturnId] = useState<string | null>(null);
  const [returnAmount, setReturnAmount] = useState("");
  const [returnDate, setReturnDate] = useState(localDate);

  async function load() {
    setError("");
    const [a, b] = await Promise.all([
      supabase.from("borrowings").select("id,person,direction,amount,date").order("created_at", { ascending: false }),
      supabase.from("borrowing_returns").select("id,borrowing_id,amount,date").order("date", { ascending: false }),
    ]);
    if (a.error || b.error) setError("Could not load borrowing records. Please try again.");
    else { setLoans(a.data ?? []); setReturns(b.data ?? []); }
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!person.trim() || !validReturn(Number(amount), Number(amount))) return;
    setBusy(true); setError("");
    try {
      const { data, error: saveError } = await supabase.from("borrowings").insert({ person: person.trim(), direction, amount: Number(amount), date }).select("id,person,direction,amount,date").single();
      if (saveError || !data) { setError("Could not save borrowing. Please try again."); return; }
      setLoans((old) => [data, ...old]); setPerson(""); setAmount("");
    } catch { setError("Could not save borrowing. Please try again."); }
    finally { setBusy(false); }
  }
  async function recordReturn(e: React.FormEvent, loan: Borrowing) {
    e.preventDefault();
    const balance = remainingBalance(loan, returns);
    if (!validReturn(Number(returnAmount), balance)) { setError("Enter a return amount no greater than " + money(balance) + "."); return; }
    setBusy(true); setError("");
    try {
      const { data, error: saveError } = await supabase.from("borrowing_returns").insert({ borrowing_id: loan.id, amount: Number(returnAmount), date: returnDate }).select("id,borrowing_id,amount,date").single();
      if (saveError || !data) { setError(saveError?.message ?? "Could not save return. Please try again."); return; }
      setReturns((old) => [data, ...old]); setReturnId(null); setReturnAmount("");
    } catch { setError("Could not save return. Please try again."); }
    finally { setBusy(false); }
  }
  async function remove(id: string, isReturn = false) {
    if (!window.confirm(isReturn ? "Delete this return record?" : "Delete this borrowing and all its returns?")) return;
    setBusy(true); setError("");
    try {
      const result = await supabase.from(isReturn ? "borrowing_returns" : "borrowings").delete().eq("id", id);
      if (result.error) { setError("Could not delete record. Please try again."); return; }
      if (isReturn) setReturns((old) => old.filter((r) => r.id !== id));
      else { setLoans((old) => old.filter((l) => l.id !== id)); setReturns((old) => old.filter((r) => r.borrowing_id !== id)); }
    } catch { setError("Could not delete record. Please try again."); }
    finally { setBusy(false); }
  }
  const total = (kind: string) => loans.filter((l) => l.direction === kind).reduce((sum, l) => sum + remainingBalance(l, returns), 0);

  return <section className="space-y-5 border-t border-border pt-6 text-foreground" aria-labelledby="borrow-title">
    <h2 id="borrow-title" className="text-xl font-semibold">Borrow & return</h2>
    <div className="grid grid-cols-2 gap-3">
      <div className="min-w-0 rounded-lg bg-secondary p-4"><p className="flex items-center gap-1 text-sm text-muted-foreground"><ArrowDownLeft className="size-4" /> I owe</p><p className="break-words text-xl font-bold">{money(total("borrowed"))}</p></div>
      <div className="min-w-0 rounded-lg bg-secondary p-4"><p className="flex items-center gap-1 text-sm text-muted-foreground"><ArrowUpRight className="size-4" /> Owed to me</p><p className="break-words text-xl font-bold">{money(total("lent"))}</p></div>
    </div>
    {error && <div role="alert" className="text-sm text-destructive">{error}<Button variant="link" onClick={() => void load()}>Retry loading</Button></div>}
    <form onSubmit={add} className="space-y-3">
      <div className="flex gap-2" role="group" aria-label="Borrowing direction">
        <Button type="button" variant={direction === "borrowed" ? "default" : "outline"} aria-pressed={direction === "borrowed"} onClick={() => setDirection("borrowed")}><ArrowDownLeft /> I borrowed</Button>
        <Button type="button" variant={direction === "lent" ? "default" : "outline"} aria-pressed={direction === "lent"} onClick={() => setDirection("lent")}><ArrowUpRight /> I lent</Button>
      </div>
      <label className="block text-sm">{direction === "borrowed" ? "Borrowed from" : "Lent to"}<input required maxLength={150} className={inputClass} placeholder="Person's name" value={person} onChange={(e) => setPerson(e.target.value)} /></label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block text-sm">Amount<input required className={inputClass} type="number" min="0.01" max="999999999999.99" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <label className="block text-sm">Borrowing date<input required className={inputClass} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <Button type="submit" disabled={busy || loading} className="w-full"><Plus />{busy ? "Saving…" : "Add borrowing"}</Button>
    </form>
    {loading ? <p role="status" className="text-sm text-muted-foreground">Loading borrowing records…</p> : loans.length === 0 ? <p className="text-sm text-muted-foreground">No borrowing records yet.</p> :
      <ul className="space-y-3">{loans.map((loan) => {
        const balance = remainingBalance(loan, returns);
        const history = returns.filter((r) => r.borrowing_id === loan.id);
        return <li key={loan.id} className="space-y-3 rounded-lg border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-semibold">{loan.person}</h3><p className="text-xs text-muted-foreground">{loan.direction === "borrowed" ? "Borrowed from" : "Lent to"} · {displayDate(loan.date)}</p></div><Button variant="ghost" size="icon" aria-label={`Delete borrowing from ${loan.person}`} title="Delete borrowing" disabled={busy} onClick={() => void remove(loan.id)}><Trash2 className="text-destructive" /></Button></div>
          <div className="flex flex-wrap justify-between gap-2 text-sm"><span>Original: {money(loan.amount)}</span><strong>{balance === 0 ? "Fully returned" : "Remaining: " + money(balance)}</strong></div>
          {history.length > 0 && <ul className="border-t border-border pt-2">{history.map((r) => <li key={r.id} className="flex items-center justify-between gap-2 text-sm"><span>Returned {money(r.amount)} · {displayDate(r.date)}</span><Button size="icon" variant="ghost" title="Delete return" aria-label={`Delete return of ${r.amount} for ${loan.person}`} disabled={busy} onClick={() => void remove(r.id, true)}><Trash2 className="size-3 text-destructive" /></Button></li>)}</ul>}
          {balance > 0 && (returnId === loan.id ? <form className="space-y-3 border-t border-border pt-3" onSubmit={(e) => void recordReturn(e, loan)}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label className="text-sm">Return amount<input autoFocus required type="number" min="0.01" max={balance} step="0.01" className={inputClass} value={returnAmount} onChange={(e) => setReturnAmount(e.target.value)} /></label><label className="text-sm">Return date<input required type="date" className={inputClass} value={returnDate} onChange={(e) => setReturnDate(e.target.value)} /></label></div>
            <div className="flex gap-2"><Button type="submit" disabled={busy}>Save return</Button><Button type="button" variant="ghost" onClick={() => setReturnId(null)}><X /> Cancel</Button></div>
          </form> : <Button variant="outline" disabled={busy} onClick={() => { setReturnId(loan.id); setReturnAmount(String(balance)); setReturnDate(localDate()); setError(""); }}>Record return</Button>)}
        </li>;
      })}</ul>}
  </section>;
}