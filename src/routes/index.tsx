import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  Brain,
  CheckCircle2,
  FolderSearch,
  Radar,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const description =
  "Product Failure Detective analyses customer complaints, remembers previous issues and surfaces recurring patterns that may point to a product defect.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Product Failure Detective — find possible defects in customer complaints" },
      { name: "description", content: description },
      { property: "og:title", content: "Product Failure Detective" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  {
    icon: Radar,
    title: "Defect detection engine",
    text: "Complaints are grouped by product and issue, scored on volume, wording similarity, recurrence and batch concentration — then graded from weak to strong signal.",
  },
  {
    icon: Sparkles,
    title: "AI evidence analysis",
    text: "Every alert arrives as a dossier: what the pattern looks like, the evidence behind it, hypotheses to test and the checks to run next.",
  },
  {
    icon: FolderSearch,
    title: "Investigation records",
    text: "Findings, corrective actions and outcomes stay attached to each pattern, with status and verdict rules that keep conclusions honest.",
  },
  {
    icon: Brain,
    title: "Institutional memory",
    text: "Complaints, alerts and closed investigations are remembered, so the tenth complaint of a known failure is recognised the moment it lands.",
  },
  {
    icon: Activity,
    title: "Quality analytics",
    text: "Track complaint trends, the most reported products, category breakdowns and batch-wise patterns across every month.",
  },
  {
    icon: ShieldCheck,
    title: "Evidence, not guesswork",
    text: "A pattern stays unverified until an investigation concludes otherwise. The AI proposes hypotheses — it never declares a defect.",
  },
];

function Index() {
  const navigate = useNavigate();

  // Signed-in visitors go straight to their workspace.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-sidebar text-sidebar-foreground">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(60rem 32rem at 75% -6%, oklch(0.72 0.13 195 / 16%), transparent 60%), radial-gradient(48rem 28rem at 8% 30%, oklch(0.6 0.13 235 / 13%), transparent 65%)",
        }}
      />
      <header className="relative z-10">
        <div className="glass sticky top-0 z-10 border-b border-sidebar-border">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandMark />
              <span className="truncate font-display text-[15px] font-bold tracking-tight text-sidebar-accent-foreground">
                Product Failure Detective
              </span>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="hidden items-center gap-1.5 rounded-full border border-sidebar-border bg-sidebar-accent/60 px-3 py-1 text-xs font-medium text-sidebar-foreground/90 md:inline-flex">
                <span className="relative flex size-1.5">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-teal opacity-75" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-teal" />
                </span>
                AI engine live
              </span>
              <Button asChild size="sm" className="shrink-0">
                <Link to="/auth">Sign in</Link>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pt-16 pb-10 sm:pt-24">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div style={{ animation: "var(--animate-fade-up)" }}>
              <p className="inline-flex items-center gap-2 rounded-full border border-sidebar-border bg-sidebar-accent/60 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-teal uppercase">
                <Sparkles className="size-3.5" />
                AI complaint intelligence
              </p>
              <h1 className="mt-5 font-display text-4xl leading-[1.08] font-bold tracking-tight text-sidebar-accent-foreground sm:text-5xl lg:text-[3.4rem]">
                Catch a failing product
                <br />
                <span className="text-gradient">while it is still a pattern.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-sidebar-foreground/85 sm:text-lg">
                Product Failure Detective turns scattered customer complaints into clear, evidence-backed defect alerts —
                with AI analysis, batch tracing and investigation records in one professional workspace.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="h-12 px-7 text-[15px] shadow-glow-primary">
                  <Link to="/auth">
                    Open the workspace
                    <TrendingUp className="ml-1 size-4" />
                  </Link>
                </Button>
                <a
                  href="#capabilities"
                  className="inline-flex h-12 items-center rounded-lg border border-sidebar-border bg-sidebar-accent/40 px-6 text-[15px] font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
                >
                  See how it works
                </a>
              </div>
              <dl className="mt-12 grid max-w-md grid-cols-3 gap-6">
                {[
                  ["Signal score", "Volume · similarity · recurrence · batch"],
                  ["AI dossiers", "Evidence · hypotheses · next checks"],
                  ["Full trace", "Complaint to conclusion"],
                ].map(([term, detail]) => (
                  <div key={term}>
                    <dt className="font-display text-sm font-semibold text-sidebar-accent-foreground">{term}</dt>
                    <dd className="mt-1 text-xs leading-relaxed text-sidebar-foreground/70">{detail}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Product preview mock */}
            <div className="relative" style={{ animation: "var(--animate-fade-up)", animationDelay: "120ms" }} aria-hidden>
              <div className="animate-float rounded-2xl border border-sidebar-border bg-sidebar-accent/70 p-4 shadow-pop backdrop-blur">
                <div className="rounded-xl border border-sidebar-border bg-sidebar p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold tracking-wide text-sidebar-foreground/70 uppercase">
                      Defect alert
                    </p>
                    <span className="rounded-full bg-critical/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-400">
                      Strong signal
                    </span>
                  </div>
                  <p className="mt-3 font-display text-lg font-semibold text-sidebar-accent-foreground">
                    AquaPure Kettle 1.7L · Overheating
                  </p>
                  <div className="mt-4 space-y-3">
                    {[
                      ["Complaint volume", 86],
                      ["Wording similarity", 72],
                      ["Batch concentration", 91],
                    ].map(([label, pct]) => (
                      <div key={label as string}>
                        <div className="flex items-center justify-between text-xs text-sidebar-foreground/80">
                          <span>{label}</span>
                          <span className="font-mono tabular-nums">{pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-sidebar-accent">
                          <div
                            className="h-1.5 rounded-full bg-gradient-to-r from-teal to-primary"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 rounded-lg border border-teal/20 bg-teal/10 p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-teal uppercase">
                      <Sparkles className="size-3" />
                      AI analysis
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-sidebar-foreground/90">
                      Three similar overheating complaints cluster on batch B-2481 within eleven days. Recommended:
                      review heating-element supplier records.
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-2 border-t border-sidebar-border pt-3 font-mono text-[11px] text-sidebar-foreground/60">
                    <CheckCircle2 className="size-3.5 text-teal" />
                    Evidence linked · CMP-1042, CMP-1046, CMP-1051
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities */}
        <section id="capabilities" className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
          <p className="text-sm font-semibold tracking-wide text-teal uppercase">Capabilities</p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold tracking-tight text-sidebar-accent-foreground sm:text-4xl">
            Everything a quality team needs to move first
          </h2>
          <ul className="stagger mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li
                key={f.title}
                className="card-hover group rounded-xl border border-sidebar-border bg-sidebar-accent/40 p-6"
              >
                <span className="grid size-10 place-items-center rounded-lg bg-teal/12 text-teal transition-colors group-hover:bg-teal/20">
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-4 font-display text-base font-semibold text-sidebar-accent-foreground">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-sidebar-foreground/80">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-5 pb-16 sm:pb-24">
          <div className="rounded-2xl border border-sidebar-border bg-sidebar-accent/30 p-8 sm:p-12">
            <h2 className="font-display text-2xl font-bold tracking-tight text-sidebar-accent-foreground sm:text-3xl">
              From complaint to conclusion
            </h2>
            <ol className="mt-10 grid gap-8 sm:grid-cols-3">
              {[
                {
                  step: "01",
                  title: "Record",
                  text: "A complaint is logged — or pasted in and read by AI, which fills the form and files its first assessment.",
                },
                {
                  step: "02",
                  title: "Detect",
                  text: "The engine groups related complaints, scores the pattern and raises a graded alert with the evidence attached.",
                },
                {
                  step: "03",
                  title: "Resolve",
                  text: "Your team investigates, records findings and corrective action, and the verdict is remembered for next time.",
                },
              ].map((s) => (
                <li key={s.step} className="relative">
                  <span className="font-mono text-sm font-semibold text-teal">{s.step}</span>
                  <h3 className="mt-2 font-display text-lg font-semibold text-sidebar-accent-foreground">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-sidebar-foreground/80">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-5 pb-20 text-center sm:pb-28">
          <h2 className="font-display text-3xl font-bold tracking-tight text-sidebar-accent-foreground sm:text-4xl">
            Stop reading complaints one by one.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-sidebar-foreground/85">
            Sign in and open a workspace that already knows what your customers are telling you.
          </p>
          <Button asChild size="lg" className="mt-8 h-12 px-8 text-[15px] shadow-glow-primary">
            <Link to="/auth">Open the workspace</Link>
          </Button>
        </section>
      </main>

      <footer className="relative z-10 border-t border-sidebar-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-xs text-sidebar-foreground/60 sm:flex-row">
          <div className="flex items-center gap-2">
            <BrandMark className="size-5" />
            <span>Product Failure Detective</span>
          </div>
          <p>Complaint intelligence for quality teams</p>
        </div>
      </footer>
    </div>
  );
}
