import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FolderSearch, Radar, ShieldCheck } from "lucide-react";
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
    title: "Possible defect alerts",
    text: "Similar complaints, recurring issues and batch concentrations are grouped with the evidence behind them.",
  },
  {
    icon: FolderSearch,
    title: "Investigations that keep a record",
    text: "Findings, status, solutions and outcomes stay attached to each pattern.",
  },
  {
    icon: ShieldCheck,
    title: "Nothing is confirmed by guesswork",
    text: "A pattern stays unverified until an investigation concludes otherwise.",
  },
];

function Index() {
  const navigate = useNavigate();

  // Signed-in visitors go straight to their workspace.
  useEffect(() => {
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;

      const requestedAccess = sessionStorage.getItem("pfd_sign_in_intent");
      sessionStorage.removeItem("pfd_sign_in_intent");
      const signedInEmail = data.session.user.email?.toLowerCase();

      const adminEmails = ["vishalgollapally76@gmail.com", "gadeela.lokeshwar@gmail.com"];
      if (requestedAccess === "admin" && !adminEmails.includes(signedInEmail ?? "")) {
        await supabase.auth.signOut();
        sessionStorage.setItem(
          "pfd_admin_access_error",
          "Access denied. This Google account is not authorised as an administrator.",
        );
        void navigate({ to: "/auth", replace: true });
        return;
      }

      void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-sidebar text-sidebar-foreground">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark />
          <span className="truncate font-bold text-sidebar-accent-foreground">Product Failure Detective</span>
        </div>
        <Button asChild variant="secondary" size="sm" className="shrink-0">
          <Link to="/auth">Sign in</Link>
        </Button>
      </header>
      <main className="mx-auto max-w-5xl px-5 pt-10 pb-16 sm:pt-20">
        <p className="text-sm font-semibold tracking-wide text-sidebar-primary uppercase">Complaint intelligence for quality teams</p>
        <h1 className="mt-3 max-w-3xl text-4xl leading-tight font-extrabold text-sidebar-accent-foreground sm:text-6xl">
          Catch a failing product while it is still a pattern.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed sm:text-lg">{description}</p>
        <Button asChild size="lg" className="mt-8 bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90">
          <Link to="/auth">Open the workspace</Link>
        </Button>
        <ul className="mt-14 grid gap-4 sm:grid-cols-3">
          {points.map((p) => (
            <li key={p.title} className="rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-5">
              <p.icon className="size-5 text-sidebar-primary" />
              <h2 className="mt-3 font-semibold text-sidebar-accent-foreground">{p.title}</h2>
              <p className="mt-1 text-sm leading-relaxed">{p.text}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
