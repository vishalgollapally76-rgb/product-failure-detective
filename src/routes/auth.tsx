import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Product Failure Detective" },
      { name: "description", content: "Sign in to Product Failure Detective." },
      { property: "og:title", content: "Sign in — Product Failure Detective" },
      { property: "og:description", content: "Sign in to Product Failure Detective." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [pendingProvider, setPendingProvider] = useState<"google" | "apple" | "microsoft" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) void navigate({ to: "/dashboard", replace: true });
    });
    return () => { active = false; };
  }, [navigate]);

  const signIn = async (provider: "google" | "apple" | "microsoft") => {
    setError(null);
    setPendingProvider(provider);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
        ...(provider === "google" ? { extraParams: { prompt: "select_account" } } : {}),
      });
      if (result.redirected) return;
      if (result.error) {
        setError(provider + " sign-in is unavailable right now. Please try another sign-in option.");
        return;
      }
      await navigate({ to: "/dashboard", replace: true });
    } catch {
      setError(provider + " sign-in did not complete. Please try again.");
    } finally {
      setPendingProvider(null);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-sidebar px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-card sm:p-8">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark />
          <span className="font-bold text-card-foreground">Product Failure Detective</span>
        </Link>
        <h1 className="mt-6 text-2xl font-bold text-card-foreground">Welcome</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Sign in to continue. Your access is determined automatically from your account.
        </p>
        <div className="mt-6 grid gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={pendingProvider !== null}
            onClick={() => void signIn("google")}
            className="h-12 w-full justify-center gap-2.5 border-[#747775] bg-white text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]"
          >
            {pendingProvider === "google" ? <Loader2 className="animate-spin" /> : (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
            )}
            Continue with Google
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pendingProvider !== null}
            onClick={() => void signIn("apple")}
            className="h-12 w-full justify-center gap-2.5 text-sm font-medium"
          >
            {pendingProvider === "apple" ? <Loader2 className="animate-spin" /> : (
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]" fill="currentColor">
                <path d="M16.7 12.8c0-2 1.6-3 1.7-3.1-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.7.8-3.4.8-.7 0-1.8-.8-3-.8-1.5 0-2.9.9-3.7 2.2-1.6 2.7-.4 6.7 1.1 8.9.7 1.1 1.5 2.3 2.6 2.2 1-.1 1.4-.7 2.7-.7s1.7.7 2.8.7c1.2 0 1.9-1.1 2.6-2.2.8-1.2 1.1-2.4 1.1-2.5-.1 0-2.3-.9-2.3-3.8ZM14.4 6.5c.6-.7 1-1.7.9-2.7-.9 0-2 .6-2.6 1.3-.6.6-1.1 1.6-1 2.6 1 .1 2-.5 2.7-1.2Z" />
              </svg>
            )}
            Continue with Apple
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pendingProvider !== null}
            onClick={() => void signIn("microsoft")}
            className="h-12 w-full justify-center gap-2.5 text-sm font-medium"
          >
            {pendingProvider === "microsoft" ? <Loader2 className="animate-spin" /> : (
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
                <path fill="#F25022" d="M2 2h9.5v9.5H2z" />
                <path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z" />
                <path fill="#00A4EF" d="M2 12.5h9.5V22H2z" />
                <path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z" />
              </svg>
            )}
            Continue with Microsoft
          </Button>
        </div>
        {error ? <p role="alert" className="mt-4 text-sm font-medium text-destructive">{error}</p> : null}
      </div>
    </div>
  );
}
