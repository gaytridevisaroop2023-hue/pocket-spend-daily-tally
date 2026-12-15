# Pocket Spend finance dashboard upgrade

## What will change
- Keep the existing private sign-in, saved expense history, date-based summaries, month history, and separate borrow/return panel.
- Expand the signed-in tracker into a responsive dashboard with income, expense, net balance, and monthly savings summaries; weekly/monthly spending charts; category totals; searchable/filterable transaction history; and monthly budget progress.
- Add create, edit, and delete for both income and expense entries, with clear validation, loading, and error states.
- Add a light/dark appearance toggle that remembers the user's choice.
- Verify core calculations with focused tests and check the actual signed-in screens at desktop and mobile widths.

## Technical details
- Keep each user's finance records private using the existing authenticated access rules.
- Extend the existing expense records additively with an income/expense kind, preserving all current expense rows and their history.
- Store each user's per-month budget in a new owner-scoped table with explicit Data API grants and row-level access policies.
- Keep borrowing and repayment records in their existing separate tables and preserve the dedicated borrowing panel.
- Use existing React, Tailwind semantic tokens, Supabase client, and installed charting library; add no new dependencies.