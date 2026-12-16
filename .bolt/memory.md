# Project memory

## Product intent & audience

- **Product Failure Detective** (imported from GitHub) — quality-intelligence SaaS that detects failing products early from customer complaints.
- Full functional inventory (all real, Supabase-backed, AI via authenticated server functions):
  - Landing page + sign-in (Google/Lovable), session-guarded workspace.
  - Dashboard: stat cards, 6-month complaint trend chart, top alerts, recent complaints, investigations, high-risk batches, status breakdown, activity timeline.
  - Complaints: searchable/filterable register, rich new-complaint form with "Fill with AI" (parses pasted customer messages), detail sheet with AI triage, customer history, same-batch complaints, similar-wording matches.
  - Defect detection: rule engine (product+category grouping, 3+ complaints → alert) scored on volume, wording similarity, recurrence, batch concentration; grades high/medium/low; AI analysis with evidence, hypotheses, recommended checks.
  - Investigations: open from alert → findings → corrective action/outcome → status (open/in-progress/resolved/closed) and verdict (unresolved/confirmed/false alarm), saved to AI memory.
  - Analytics: product ranking bars, category donut, batch stacked trends, monthly bars, month-by-month table.
  - Memory: ask-your-data Q&A with cited sources, sync status counts.
  - Integrations: live status for rules engine, memory service, AI provider.
- Target use case: national-level hackathon presentation; product must read as a real polished commercial AI product.

## Brand personality & voice

- Premium, professional, modern AI SaaS; confident and intelligence-driven.
- Tone around detection: "case file / evidence dossier" metaphor resonates and is now used in UI (alert cards as evidence dossiers with signal meters, AI intelligence panels).

## Visual design & UX direction

- **Approved and implemented palette**: deep slate-navy darks + electric blue/teal primary; severity scale crimson → amber → emerald (oklch, consistent light + dark).
- Typography: distinctive geometric display face for headings, mono for references/batch IDs, 3-weight system.
- Implemented system: layered shadows, gradient borders on AI panels, glassy sticky navs, hover elevation/press feedback, consistent badges, soft page fade-ins, fast subtle transitions, focus rings.
- Landing page (flagship): cinematic dark hero with animated headline, live-looking defect-alert preview (signal meters + AI panel), capabilities grid, "complaint to conclusion" walkthrough, closing CTA.
- Dashboard: refined stat cards, trend chart with gradient fill and dotted grid, severity meters on alert rows, animated progress bars.
- Defect detection: evidence-dossier alert cards with signal-strength score meters, gradient batch bars, gradient-bordered AI panels, shimmering "analysing" state.
- Charts polished: rounded stacked bars, gradient fills, improved tooltips/legends.
- User priorities: visual quality, consistency and UX over unnecessary animations; consistency and full responsiveness across all pages (mobile/tablet/desktop).

## Decisions, constraints & rationale

- Redesign only — never rebuild from scratch; preserve all features, workflows, backend, DB connections, auth, APIs, detection logic; no dummy data; no unnecessary feature changes.
- Work only on the redesign branch. Project is NOT connected to git in this environment — nothing done here can push/pull/overwrite GitHub; original repo and main branch are untouched. Rely on Bolt Version History checkpoints (restorable) instead.
- Checkpoints saved before/after each major stage; user confirmed all pages must stay consistent and fully responsive.
- Implementation order followed: design-system foundation → landing page → app pages (sidebar primitives read from tokens so shared components inherit palette automatically).
- Post-redesign verification completed: build passes, 21 existing tests pass, lint clean apart from six pre-existing warnings in the standard UI kit (untouched). No backend/DB/auth/AI logic modified.

## Open questions & assumptions

- Assumption (confirmed in practice): styling/layout-only changes satisfied the "exceptional transformation" goal without touching backend code.
- Remaining verification points if user reports issues: responsive behavior on edge viewports; light-mode palette tuning (design work centred on the dark theme); chart/animation performance on slower machines during the live demo.