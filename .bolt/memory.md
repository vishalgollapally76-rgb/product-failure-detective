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
- Target use case: national-level hackathon presentation; product must read as a real commercial AI product.

## Brand personality & voice

- Premium, professional, modern AI SaaS; confident and intelligence-driven.
- Tone around detection: "case file / evidence dossier" metaphor resonates.

## Visual design & UX direction

- **Agreed direction (pending final approval)**: deep slate-navy darks + electric blue/teal primary; severity scale crimson → amber → emerald (oklch, consistent light + dark).
- Typography: distinctive geometric display face for headings, mono for references/batch IDs, clear 3-weight system.
- Current weaknesses identified: generic admin-template look; flat hierarchy (all panels identical); weak landing page; plain default Recharts styling; severity presented as small text pills; no motion language; bare empty/error states; dark theme missing custom signal-token overrides.
- Planned upgrades: layered shadows, gradient borders on AI panels, glassy sticky nav; cinematic dark landing hero with product mock; count-up stats, staggered entrances; evidence-dossier alert cards with score meters and "AI intelligence" panels; shimmering AI-analysis states; polished charts (gradients, rounded stacks, better tooltips/legends); consistent badges, hover lifts, focus rings, fast subtle transitions; fully responsive (mobile/tablet/desktop).
- Landing page is the judges' first impression — flag as flagship page.

## Decisions, constraints & rationale

- Redesign only — do NOT rebuild from scratch; preserve all features, workflows, backend, DB connections, auth, APIs, detection logic; no dummy data; no unnecessary feature changes.
- Work only on the redesign branch; do not modify main. Note: project isn't connected to git in this environment — relying on Bolt Version History checkpoints instead (current state restorable).
- Re-test existing functionality and verify build after redesign.
- Plan presented first; awaiting user approval before implementing major changes (also confirming blue/teal brand-color choice).
- Implementation order: design-system foundation → landing page → app pages.

## Open questions & assumptions

- Awaiting user approval of the plan and the blue/teal + crimson/amber/emerald palette.
- Assumption: styling/layout-only changes are sufficient to satisfy "exceptional transformation" without touching backend code.