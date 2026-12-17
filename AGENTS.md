<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Data access: pages read and write through the browser Supabase client in `src/lib/queries.ts` (query options + mutation functions), protected by RLS. Why: all data is team-visible to signed-in users, so no server function is needed for plain CRUD.
- Signed-in pages live under `src/routes/_authenticated/` (client-rendered); routes load with `ensureQueryData` and render with `useSuspenseQuery`, using `PagePending` and `PageError` from `src/components/page.tsx`. Why: one consistent loading and error path.
- Pattern detection is pure, rule-based code in `src/lib/detection.ts`, covered by `src/test/detection.test.ts`; aggregations are in `src/lib/analytics.ts`. Why: keeps rules testable and swappable when AI analysis arrives.
- Verdict labels come only from `alertVerdict()`; never write "confirmed" for a pattern anywhere else. Why: a defect is confirmed solely by an investigation conclusion.
- Hindsight and Groq plug in through the interfaces in `src/lib/integrations/providers.ts`, called from server functions (keys stay server-side). Do not add stub implementations. Why: no fake AI or memory.
- Validation rules and shared types live in `src/lib/domain.ts`; database CHECK constraints mirror the length limits. Why: one source of truth for forms.
- Colours come from tokens in `src/styles.css` (`signal`, `success`, `primary-soft` added); the Google sign-in button is the only place with brand-mandated hex values.
- Administrators are rows in `public.user_roles`, checked with `has_role()` in RLS and with `requireAdmin()` in staff-only server functions; customers read only their own complaints. Why: the email list in the route guard only decides which screens show and is not a security check.
