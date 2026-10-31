CREATE TABLE public.borrowings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid(),
 person text NOT NULL CHECK (length(trim(person)) > 0),
 direction text NOT NULL DEFAULT 'borrowed' CHECK (direction IN ('borrowed', 'lent')),
 amount numeric(14,2) NOT NULL CHECK (amount > 0),
 date date NOT NULL DEFAULT CURRENT_DATE,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.borrowings TO authenticated;
GRANT ALL ON public.borrowings TO service_role;
ALTER TABLE public.borrowings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own borrowings" ON public.borrowings FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Add own borrowings" ON public.borrowings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Delete own borrowings" ON public.borrowings FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.borrowing_returns (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 borrowing_id uuid NOT NULL REFERENCES public.borrowings(id) ON DELETE CASCADE,
 user_id uuid NOT NULL DEFAULT auth.uid(),
 amount numeric(14,2) NOT NULL CHECK (amount > 0),
 date date NOT NULL DEFAULT CURRENT_DATE,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.borrowing_returns TO authenticated;
GRANT ALL ON public.borrowing_returns TO service_role;
ALTER TABLE public.borrowing_returns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own returns" ON public.borrowing_returns FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Add own returns" ON public.borrowing_returns FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.borrowings b WHERE b.id = borrowing_id AND b.user_id = auth.uid()));
CREATE POLICY "Delete own returns" ON public.borrowing_returns FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE FUNCTION public.validate_borrowing_return() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE original_amount numeric; owner_id uuid; returned_amount numeric;
BEGIN
 SELECT amount, user_id INTO original_amount, owner_id FROM public.borrowings WHERE id = NEW.borrowing_id FOR UPDATE;
 IF original_amount IS NULL OR owner_id IS DISTINCT FROM auth.uid() OR NEW.user_id IS DISTINCT FROM owner_id THEN
  RAISE EXCEPTION 'This borrowing is not available to your account';
 END IF;
 SELECT COALESCE(sum(amount), 0) INTO returned_amount FROM public.borrowing_returns WHERE borrowing_id = NEW.borrowing_id;
 IF NEW.amount > original_amount - returned_amount THEN
  RAISE EXCEPTION 'Return amount exceeds the remaining balance';
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER borrowing_return_balance BEFORE INSERT ON public.borrowing_returns FOR EACH ROW EXECUTE FUNCTION public.validate_borrowing_return();
CREATE INDEX borrowings_owner_idx ON public.borrowings(user_id);
CREATE INDEX borrowing_returns_parent_idx ON public.borrowing_returns(borrowing_id);