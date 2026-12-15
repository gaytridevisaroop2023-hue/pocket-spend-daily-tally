ALTER TABLE public.expenses
  ADD COLUMN kind text NOT NULL DEFAULT 'expense';

ALTER TABLE public.expenses
  ADD CONSTRAINT expenses_kind_check CHECK (kind IN ('expense', 'income'));

CREATE TABLE public.monthly_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  budget_month date NOT NULL CHECK (EXTRACT(DAY FROM budget_month) = 1),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT monthly_budgets_user_month_unique UNIQUE (user_id, budget_month)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.monthly_budgets TO authenticated;
GRANT ALL ON public.monthly_budgets TO service_role;
ALTER TABLE public.monthly_budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own monthly budgets" ON public.monthly_budgets FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Add own monthly budgets" ON public.monthly_budgets FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Update own monthly budgets" ON public.monthly_budgets FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Delete own monthly budgets" ON public.monthly_budgets FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);