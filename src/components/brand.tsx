import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8 shrink-0", className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <circle cx="28" cy="28" r="12" fill="none" strokeWidth="5" className="stroke-primary-foreground" />
      <path d="M37 37l11 11" strokeWidth="6" strokeLinecap="round" className="stroke-signal" />
      <path
        d="M23 28h3l2-4 3 8 2-4h3"
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-signal"
      />
    </svg>
  );
}
