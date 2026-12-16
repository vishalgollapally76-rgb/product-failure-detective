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
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) void navigate({ to: "/dashboard", replace: true });
    });
    return () => { active = false; };
  }, [navigate]);

  const signIn = async () => {
    setError(null);
    setPending(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin, extraParams: { prompt: "select_account" } });
      if (result.redirected) return;
      if (result.error) {
        setError("Sign-in did not complete. Please try again.");
        return;
      }
      await navigate({ to: "/dashboard", replace: true });
    } catch {
      setError("Sign-in did not complete. Please try again.");
    } finally {
      setPending(false);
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
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => void signIn()}
          className="mt-6 h-12 w-full justify-center gap-2.5 border-[#747775] bg-white text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]"
        >
          {pending ? <Loader2 className="animate-spin" /> : (
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
              <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
              <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
            </svg>
          )}
          Continue with Google
        </Button>
        {error ? <p role="alert" className="mt-4 text-sm font-medium text-destructive">{error}</p> : null}
      </div>
    </div>
  );
}
