<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep borrowing and repayment records in separate owner-scoped tables and a dedicated borrowing panel, so loans never inflate expense totals.
- Validate repayment balances under a parent-row lock in the database, so simultaneous returns cannot exceed the original borrowing.
- Store income and expenses as typed rows in the existing owner-scoped expenses table, and keep monthly budgets in a separate owner-scoped table, so current history remains intact and each concept keeps its own access rules.
