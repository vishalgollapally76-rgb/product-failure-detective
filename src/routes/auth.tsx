import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Loader2, UserRound, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Product Failure Detective" },
      { name: "description", content: "Choose customer or administrator access to Product Failure Detective." },
      { property: "og:title", content: "Sign in — Product Failure Detective" },
      { property: "og:description", content: "Choose customer or administrator access to Product Failure Detective." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Provider = "google" | "lovable";
type SignInIntent = "customer" | "admin";

function AuthPage() {
  const navigate = useNavigate();
  const [pending, setPending] = useState<SignInIntent | Provider | null>(null);
  const [error, setError] = useState<string | null>(() => {
    const accessError = sessionStorage.getItem("pfd_admin_access_error");
    sessionStorage.removeItem("pfd_admin_access_error");
    return accessError;
  });

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active || !data.session) return;

      const requestedAccess = sessionStorage.getItem("pfd_sign_in_intent");
      sessionStorage.removeItem("pfd_sign_in_intent");
      const signedInEmail = data.session.user.email?.toLowerCase();
      const authorisedAdminEmail = "vishalgollapally76@gmail.com";

      if (requestedAccess === "admin" && signedInEmail !== authorisedAdminEmail) {
        await supabase.auth.signOut();
        if (active) setError("Access denied. This Google account is not authorised as an administrator.");
        return;
      }

      if (active) void navigate({ to: "/dashboard", replace: true });
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  const signIn = async (provider: Provider, intent?: SignInIntent) => {
    setError(null);
    setPending(intent ?? provider);
    if (intent) sessionStorage.setItem("pfd_sign_in_intent", intent);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
      if (result.redirected) return;
      if (result.error) {
        sessionStorage.removeItem("pfd_sign_in_intent");
        setError("Sign-in did not complete. Please try again.");
        return;
      }
      await navigate({ to: "/dashboard", replace: true });
    } catch {
      sessionStorage.removeItem("pfd_sign_in_intent");
      setError("Sign-in did not complete. Please try again.");
    } finally {
      setPending(null);
    }
  };

  const buttonClass = "h-12 w-full justify-center gap-2.5 px-3 text-sm font-medium";
  const googleIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );

  const choices: { id: SignInIntent; title: string; description: string; icon: typeof UserRound; button: string }[] = [
    { id: "customer", title: "Customer", description: "Sign in to submit and track your product complaints.", icon: UserRound, button: "Continue as customer with Google" },
    { id: "admin", title: "Administrator", description: "Access company complaints, alerts and investigations.", icon: ShieldCheck, button: "Continue as administrator with Google" },
  ];

  return (
    <div className="grid min-h-screen place-items-center bg-sidebar px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-card sm:p-8">
        <Link to="/" className="flex items-center gap-2.5">
          <BrandMark />
          <span className="font-bold text-card-foreground">Product Failure Detective</span>
        </Link>
        <h1 className="mt-6 text-2xl font-bold text-card-foreground">Welcome</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose how you want to access Product Failure Detective.
        </p>
        <div className="mt-6 grid gap-3">
          {choices.map((choice) => {
            const Icon = choice.icon;
            return (
              <section key={choice.id} className="rounded-xl border p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 rounded-lg bg-muted p-2 text-foreground"><Icon className="size-5" /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-card-foreground">{choice.title}</h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{choice.description}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending !== null}
                  onClick={() => void signIn("google", choice.id)}
                  className={`${buttonClass} mt-3 border-[#747775] bg-white text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F]`}
                >
                  {pending === choice.id ? <Loader2 className="animate-spin" /> : googleIcon}
                  {choice.button}
                </Button>
              </section>
            );
          })}
          <Button
            type="button"
            variant="ghost"
            disabled={pending !== null}
            onClick={() => void signIn("lovable")}
            className="w-full justify-center gap-2 text-sm text-muted-foreground"
          >
            {pending === "lovable" ? <Loader2 className="animate-spin" /> : <LovableMark className="size-[18px]" />}
            Continue with Lovable instead
          </Button>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          Administrator access is granted only to the authorised administrator account. Choosing the administrator option does not grant admin privileges.
        </p>
        {error ? (
          <p role="alert" className="mt-4 text-sm font-medium text-destructive">{error}</p>
        ) : null}
      </div>
    </div>
  );
}
