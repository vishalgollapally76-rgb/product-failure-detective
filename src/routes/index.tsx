import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, BrainCircuit, ChartNoAxesCombined, FolderSearch, Radar, ShieldCheck, Sparkles } from "lucide-react";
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

const points = [
  {
    icon: Radar,
    title: "Surface emerging patterns",
    text: "Group recurring complaints and batch signals, with the supporting evidence close at hand.",
  },
  {
    icon: BrainCircuit,
    title: "Build context over time",
    text: "Use retained product and investigation context to make each new review more informed.",
  },
  {
    icon: ShieldCheck,
    title: "Keep decisions evidence-led",
    text: "A pattern remains unverified until an investigation records a supported conclusion.",
  },
];

function Index() {
  const navigate = useNavigate();

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[oklch(0.14_0.045_265)] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_8%,oklch(0.38_0.13_270_/_35%),transparent_38rem),radial-gradient(ellipse_at_5%_70%,oklch(0.3_0.09_215_/_20%),transparent_32rem)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:linear-gradient(oklch(1_0_0_/_12%)_1px,transparent_1px),linear-gradient(90deg,oklch(1_0_0_/_12%)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      <header className="relative mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-6 sm:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark className="size-10 shadow-lg shadow-primary/20" />
          <div className="min-w-0">
            <span className="block truncate text-sm font-extrabold tracking-tight text-white">Product Failure Detective</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">Quality intelligence</span>
          </div>
        </div>
        <Button asChild variant="outline" size="sm" className="border-white/20 bg-white/5 text-white backdrop-blur hover:bg-white/10 hover:text-white">
          <Link to="/auth">Sign in <ArrowRight className="ml-1 size-3.5" /></Link>
        </Button>
      </header>

      <main className="relative mx-auto max-w-6xl px-5 pb-20 pt-12 sm:px-8 sm:pt-20">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/35 bg-primary/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-blue-200 shadow-lg shadow-primary/10">
            <Sparkles className="size-3.5" /> Complaint intelligence for quality teams
          </div>
          <h1 className="mt-7 text-4xl font-extrabold leading-[1.08] tracking-[-0.045em] text-white sm:text-6xl lg:text-7xl">
            Find the signal
            <span className="block bg-gradient-to-r from-blue-300 via-cyan-200 to-white bg-clip-text text-transparent">before it becomes a failure.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">{description}</p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="h-12 rounded-xl bg-blue-500 px-6 font-bold text-white shadow-xl shadow-blue-500/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-blue-400 hover:shadow-blue-500/30">
              <Link to="/auth">Open the workspace <ArrowRight className="ml-2 size-4" /></Link>
            </Button>
            <span className="text-xs text-slate-400">Evidence-led product quality monitoring</span>
          </div>
        </div>

        <div className="mt-16 grid gap-4 sm:mt-24 sm:grid-cols-3">
          {points.map((p, index) => (
            <article key={p.title} className="group rounded-2xl border border-white/10 bg-white/[0.045] p-5 shadow-2xl shadow-black/10 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-300/30 hover:bg-white/[0.075] sm:p-6">
              <div className="flex size-11 items-center justify-center rounded-xl border border-blue-300/20 bg-blue-400/10 text-blue-200 transition-transform duration-300 group-hover:scale-105">
                <p.icon className="size-5" />
              </div>
              <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">0{index + 1} / Intelligence</p>
              <h2 className="mt-2 text-base font-bold tracking-tight text-white">{p.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">{p.text}</p>
            </article>
          ))}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.035] px-5 py-4 text-xs text-slate-400">
          <span className="flex items-center gap-2"><ChartNoAxesCombined className="size-4 text-cyan-300" /> Complaints · Patterns · Investigations · Outcomes</span>
          <span className="flex items-center gap-2"><FolderSearch className="size-4 text-blue-300" /> Built for traceable decisions</span>
        </div>
      </main>
    </div>
  );
}
