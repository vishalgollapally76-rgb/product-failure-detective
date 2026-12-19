import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Bell, CheckCircle2, ClipboardList, Clock3, Package, ShieldCheck, Sparkles, MessageSquareText, Boxes, CalendarClock, ArrowUpRight, ChevronDown, ChevronUp, MessageCircle } from "lucide-react";
import { ComplaintFormDialog } from "@/components/complaint-form-dialog";
import { EmptyState, PageError, PageHeader, PagePending, Panel } from "@/components/page";
import { BatchTag } from "@/components/badges";
import { formatDate } from "@/lib/format";
import { customerComplaintsQuery, customerComplaintUpdatesQuery } from "@/lib/queries";
import { pageMeta } from "@/lib/seo";
import { askCustomerAssistant } from "@/lib/ai.functions";

export const Route = createFileRoute("/_authenticated/customer")({
  head: () => pageMeta("Customer home", "Submit a product complaint and review your reports."),
  loader: ({ context }) => context.queryClient.ensureQueryData(customerComplaintsQuery),
  pendingComponent: PagePending,
  errorComponent: PageError,
  component: CustomerHome,
});

const productVisuals: Record<string, { icon: string; category: string }> = {
  "AquaPure Water Purifier": { icon: "💧", category: "Water purifier" },
  "VoltEdge Power Bank": { icon: "🔋", category: "Power bank" },
  "CoolBreeze Air Conditioner": { icon: "❄️", category: "Air conditioner" },
  "HomeEase Washing Machine": { icon: "🫧", category: "Washing machine" },
  "ThermoPro Electric Kettle": { icon: "🫖", category: "Electric kettle" },
  "NovaTech Smartphone": { icon: "📱", category: "Smartphone" },
  "BrightView LED Television": { icon: "📺", category: "LED television" },
  "ChillBox Refrigerator": { icon: "🧊", category: "Refrigerator" },
  "QuickHeat Microwave Oven": { icon: "🍲", category: "Microwave oven" },
  "SwiftCharge Adapter": { icon: "🔌", category: "Charging adapter" },
};

function CustomerHome() {
  const { data: complaints } = useSuspenseQuery(customerComplaintsQuery);
  const { data: supportUpdates } = useSuspenseQuery(customerComplaintUpdatesQuery);
  const products = [...new Set(complaints.map((complaint) => complaint.product_name))];
  const latestComplaint = complaints[0];
  // Show the customer portal immediately; the assistant greets automatically on entry.
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [introComplete, setIntroComplete] = useState(false);
  const [assistantNudgeVisible, setAssistantNudgeVisible] = useState(true);

  useEffect(() => {
    if (!introComplete) return;
    setAssistantNudgeVisible(true);
    const nudgeTimer = window.setTimeout(() => setAssistantNudgeVisible(false), 5200);
    return () => window.clearTimeout(nudgeTimer);
  }, [introComplete]);
  const askAssistant = useServerFn(askCustomerAssistant);
  const [assistantQuestion, setAssistantQuestion] = useState("");
  const [assistantMessages, setAssistantMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const [assistantBusy, setAssistantBusy] = useState(false);

  const [assistantReply, setAssistantReply] = useState<string | null>(null);
  const recentAssistantComplaints = complaints.slice(0, 3);

  const sendAssistantQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = assistantQuestion.trim();
    if (!question || assistantBusy) return;
    setAssistantQuestion("");
    setAssistantMessages((messages) => [...messages, { role: "user", text: question }]);
    setAssistantBusy(true);
    try {
      const result = await askAssistant({ data: { question } });
      setAssistantMessages((messages) => [...messages, { role: "assistant", text: result.ok ? result.answer : result.error }]);
    } catch {
      setAssistantMessages((messages) => [...messages, { role: "assistant", text: "Sorry, I could not answer just now. Please try again." }]);
    } finally {
      setAssistantBusy(false);
    }
  };

  const showRecentComplaints = () => {
    if (recentAssistantComplaints.length === 0) {
      setAssistantReply("You haven't submitted a complaint yet. If you notice a problem with one of your products, choose Raise a complaint and I'll guide you through the process.");
      return;
    }
    setAssistantReply(
      "Here are your " + recentAssistantComplaints.length + " most recent reports: " +
      recentAssistantComplaints.map((item) => item.product_name + " — " + item.category + " (Ref: " + item.reference + ")").join("; ") +
      ". You can find the full history in Complaint tracking below.",
    );
  };

  return (
    <div className="customer-motion-page">
      {!introComplete && <div className="customer-assistant-intro-backdrop" aria-hidden="true"><div className="customer-intro-heading"><span>WELCOME TO</span><strong>PRODUCT FAILURE DETECTIVE</strong><p>Your product support journey starts here.</p></div><div className="customer-intro-orbit customer-intro-orbit-one" /><div className="customer-intro-orbit customer-intro-orbit-two" /></div>}
      <div className={`customer-assistant-float-root ${introComplete ? "customer-assistant-docked" : "customer-assistant-intro-position"}`} aria-label="Floating product support assistant">
        {assistantOpen && (
          <section className="customer-assistant-popover" aria-label="Product support assistant">
            <div className="customer-assistant-popover-head">
              <div className="customer-assistant-avatar"><Bot className="size-5" /></div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">Product Support Assistant</p>
                <p className="text-xs text-muted-foreground">Ask me about complaints and product support</p>
              </div>
              <button type="button" className="customer-assistant-toggle" onClick={() => setAssistantOpen(false)} aria-label="Close assistant">×</button>
            </div>
            <p className="mt-3 text-sm leading-6">
              {complaints.length > 0
                ? "Welcome back! I found " + complaints.length + " previous " + (complaints.length === 1 ? "complaint" : "complaints") + " in your account. Here's a quick look."
                : "Hello! I'm your Product Support Assistant. I can guide you through reporting a product issue and explain what happens next."}
            </p>
            {complaints.length > 0 ? (
              <div className="customer-assistant-history mt-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Your recent complaints</p>
                  <span className="text-[11px] text-muted-foreground">{complaints.length} total</span>
                </div>
                <div className="grid gap-2">
                  {recentAssistantComplaints.map((complaint) => (
                    <div key={complaint.id} className="customer-assistant-complaint">
                      <p className="truncate text-sm font-semibold">{complaint.product_name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{complaint.category} · {complaint.reference}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="customer-assistant-first mt-3">
                <MessageCircle className="size-4 shrink-0 text-primary" />
                <p className="text-xs text-muted-foreground">Your complaint history will appear here after your first report.</p>
              </div>
            )}
            <div className="mt-3 grid gap-2">
              <button type="button" className="customer-assistant-chip justify-center" onClick={showRecentComplaints}><ClipboardList className="size-3.5" /> Show my recent complaints</button>
              <button type="button" className="customer-assistant-chip justify-center" onClick={() => setAssistantQuestion("How do I submit a product complaint?")}>How do I report an issue?</button>
              <button type="button" className="customer-assistant-chip justify-center" onClick={() => setAssistantQuestion("What happens after I submit a complaint?")}>What happens next?</button>
            </div>
            {assistantMessages.length > 0 && <div className="customer-assistant-chat-log mt-3" aria-live="polite">
              {assistantMessages.map((message, index) => <div key={index} className={`customer-assistant-chat-message ${message.role}`}><span>{message.role === "user" ? "You" : "Assistant"}</span><p>{message.text}</p></div>)}
            </div>}
            <form className="customer-assistant-chat-form mt-3" onSubmit={sendAssistantQuestion}>
              <input value={assistantQuestion} onChange={(event) => setAssistantQuestion(event.target.value)} maxLength={500} placeholder="Ask me anything..." aria-label="Ask the product support assistant" />
              <button type="submit" disabled={assistantBusy || assistantQuestion.trim().length < 2} aria-label="Send question">{assistantBusy ? "..." : "Send"}</button>
            </form>
            {assistantReply && (
              <div className="customer-assistant-reply" role="status">
                <Bot className="mt-0.5 size-4 shrink-0 text-primary" />
                <p className="text-xs leading-5">{assistantReply}</p>
                <button type="button" className="ml-auto shrink-0 text-muted-foreground hover:text-foreground" onClick={() => setAssistantReply(null)} aria-label="Dismiss assistant response">×</button>
              </div>
            )}
            <p className="mt-3 text-[10px] text-muted-foreground">Personalized using complaint records submitted through your account.</p>
            {!introComplete && <button type="button" className="customer-intro-enter mt-4 w-full" onClick={() => { setIntroComplete(true); setAssistantOpen(false); }}>Enter customer portal <span aria-hidden="true">→</span></button>}
          </section>
        )}
        {!assistantOpen && (!introComplete || assistantNudgeVisible) && (
          <div className={`customer-assistant-greeting ${introComplete ? "customer-assistant-auto-nudge" : "customer-assistant-intro-greeting"}`} role="status">
            <span className="customer-assistant-greeting-dot" />
            <p><strong>{introComplete ? "Need a hand?" : "Welcome to Product Failure Detective!"}</strong><br />{introComplete ? "Have any questions? I’m here to help with complaints and product support." : "I am your AI support assistant. Have a question? Click me and ask about complaints or product support."}</p>
          </div>
        )}
        <button type="button" className="customer-assistant-launcher" onClick={() => setAssistantOpen((open) => !open)} aria-expanded={assistantOpen} aria-label={assistantOpen ? "Close product support assistant" : "Open product support assistant"}>
          <span className="customer-assistant-launcher-aura" />
          <span className="customer-assistant-character" aria-hidden="true">
            <span className="customer-bot-aura" />
            <span className="customer-bot-antenna"><i /></span>
            <span className="customer-bot-head">
              <i className="customer-bot-eye customer-bot-eye-left" />
              <i className="customer-bot-eye customer-bot-eye-right" />
              <i className="customer-bot-cheek customer-bot-cheek-left" />
              <i className="customer-bot-cheek customer-bot-cheek-right" />
              <i className="customer-bot-mouth" />
            </span>
            <span className="customer-bot-ear customer-bot-ear-left" />
            <span className="customer-bot-ear customer-bot-ear-right" />
            <span className="customer-bot-body"><i /><b /></span>
            <span className="customer-bot-arm customer-bot-arm-left" />
            <span className="customer-bot-arm customer-bot-arm-right" />
            <span className="customer-bot-shadow" />
          </span>
          <span className="customer-assistant-launcher-label">{assistantOpen ? "Close" : "Ask me"}</span>
        </button>
      </div>

      <div className={`customer-page-content ${introComplete ? "customer-page-revealed" : "customer-page-hidden"}`}>
      <PageHeader
        title="Customer support"
        description="Your products, complaint progress and support updates — all in one place."
      />

      <section className="customer-hero mb-5 overflow-hidden rounded-2xl border p-5 sm:p-7">
        <div className="customer-hero-orbit customer-hero-orbit-one" aria-hidden="true" />
        <div className="customer-hero-orbit customer-hero-orbit-two" aria-hidden="true" />
        <div className="relative z-10 flex flex-col items-center gap-4 text-center">
          <div className="max-w-2xl">
            <span className="customer-hero-kicker"><Sparkles className="size-3.5" /> YOUR PRODUCT CARE SPACE</span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">Your products. Your reports. <span>All in one place.</span></h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">Keep track of the products you have reported, follow complaint progress and stay informed about the support process.</p>
          </div>
          <div className="customer-hero-art customer-hero-art-centered" aria-hidden="true">
            <div className="customer-hero-glow" />
            <div className="customer-hero-device"><Package className="size-10" /></div>
            <span className="customer-hero-float customer-hero-float-one"><CheckCircle2 className="size-4" /></span>
            <span className="customer-hero-float customer-hero-float-two"><ShieldCheck className="size-4" /></span>
          </div>
          <div className="customer-hero-complaint">
            <p className="text-sm font-semibold">Need help with a product?</p>
            <p className="mt-1 text-xs text-muted-foreground">Tell us what happened. Your report will be saved for the quality team.</p>
            <div className="mt-3">
              <ComplaintFormDialog customerMode triggerClassName="customer-raise-complaint" />
            </div>
          </div>
        </div>
        <div className="customer-hero-footer relative z-10 mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t pt-4 text-xs text-muted-foreground">
          <span><CheckCircle2 className="mr-1.5 inline size-3.5 text-success" /> Reports saved to your account</span>
          <span><ShieldCheck className="mr-1.5 inline size-3.5 text-primary" /> Your reports help improve product quality</span>
        </div>
      </section>

      <div className="customer-motion-stats mb-5 grid gap-3 sm:grid-cols-3">
        <Panel title="My complaints" description="Reports submitted from your account" action={<span className="customer-stat-icon customer-stat-purple"><MessageSquareText className="size-4" /></span>}>
          <p className="text-3xl font-bold tabular-nums">{complaints.length}</p>
          <p className="customer-stat-hint mt-1 text-xs text-muted-foreground">Total submitted reports <ArrowUpRight className="ml-1 inline size-3" /></p>
        </Panel>
        <Panel title="My products" description="Products mentioned in your reports" action={<span className="customer-stat-icon customer-stat-blue"><Boxes className="size-4" /></span>}>
          <p className="text-3xl font-bold tabular-nums">{products.length}</p>
          <p className="customer-stat-hint mt-1 text-xs text-muted-foreground">Products with complaint history <ArrowUpRight className="ml-1 inline size-3" /></p>
        </Panel>
        <Panel title="Latest report" description="Most recently submitted complaint" action={<span className="customer-stat-icon customer-stat-teal"><CalendarClock className="size-4" /></span>}>
          <p className="text-lg font-semibold">{latestComplaint ? latestComplaint.reference : "—"}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {latestComplaint ? formatDate(latestComplaint.submitted_on) : "No reports yet"}
          </p>
        </Panel>
      </div>

      <Panel
        title="My products"
        description="Products you've reported an issue with. This list is built from your complaint history."
        className="customer-motion-panel mb-5"
      >
        {products.length === 0 ? (
          <EmptyState icon={Package} title="Your product list will appear here">
            When you submit a complaint, that product will be listed here for easy reference.
          </EmptyState>
        ) : (
          <div className="customer-motion-products grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => {
              const visual = productVisuals[product] ?? { icon: "📦", category: "Company product" };
              const productComplaints = complaints.filter((complaint) => complaint.product_name === product);
              const latest = productComplaints[0];
              return (
                <div key={product} className="customer-motion-product flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3">
                  <div className="customer-product-art grid size-14 shrink-0 place-items-center rounded-xl text-3xl" aria-hidden="true">
                    {visual.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{product}</p>
                    <p className="text-xs text-muted-foreground">{visual.category}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {productComplaints.length} {productComplaints.length === 1 ? "report" : "reports"} · Last reported {latest ? formatDate(latest.submitted_on) : "—"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <div className="customer-motion-lower grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,1fr)]">
        <Panel title="Complaint tracking" description="Follow the recorded progress of each report." className="customer-motion-panel">
          {complaints.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No complaints submitted yet">
              Use “Raise a complaint” to tell the company about a product issue.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {complaints.map((complaint) => (
                <li key={complaint.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{complaint.product_name} · {complaint.category}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        <span className="font-mono font-semibold text-foreground">{complaint.reference}</span>
                        {" · "}{formatDate(complaint.submitted_on)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/50 px-2.5 py-1 text-xs font-medium">
                      <CheckCircle2 className="size-3.5 text-success" /> Submitted
                    </span>
                  </div>
                  <div className="mt-3 space-y-3 border-l pl-4">
                    <div className="relative">
                      <span className="absolute top-1 left-[-21px] size-2.5 rounded-full bg-success ring-4 ring-card" />
                      <p className="text-sm font-medium">Complaint received</p>
                      <p className="text-xs text-muted-foreground">Your report has been saved for the company quality team.</p>
                    </div>
                    {supportUpdates.filter((update) => update.complaint_id === complaint.id).map((update) => (
                      <div key={update.id} className="relative">
                        <span className="absolute top-1 left-[-21px] size-2.5 rounded-full bg-primary ring-4 ring-card" />
                        <p className="text-xs text-muted-foreground">{formatDate(update.created_at)}</p>
                        <p className="text-sm font-medium">
                          {update.update_type === "under_review" ? "Under review" :
                            update.update_type === "more_information" ? "More information requested" :
                            update.update_type === "in_progress" ? "Investigation in progress" :
                            update.update_type === "resolved" ? "Resolution update" : "Company update"}
                        </p>
                        <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">{update.message}</p>
                      </div>
                    ))}
                    {supportUpdates.every((update) => update.complaint_id !== complaint.id) && (
                      <p className="text-xs text-muted-foreground">The quality team has not posted another customer-facing update yet.</p>
                    )}
                  </div>
                  {complaint.batch_id && complaint.batch_id !== "UNKNOWN" ? (
                    <div className="mt-3"><BatchTag>{complaint.batch_id}</BatchTag></div>
                  ) : (
                    <p className="mt-3 text-xs text-muted-foreground">Batch ID not provided</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="customer-motion-side space-y-5">
          <Panel title="Support updates" description="Company messages and progress updates" className="customer-motion-panel">
            {supportUpdates.length === 0 ? (
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Bell className="size-4" /></span>
                <div>
                  <p className="text-sm font-medium">No company updates yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">Customer-facing messages from the quality team will appear here.</p>
                </div>
              </div>
            ) : (
              <ul className="space-y-3">
                {supportUpdates.slice(0, 5).map((update) => {
                  const complaint = complaints.find((item) => item.id === update.complaint_id);
                  return (
                    <li key={update.id} className="rounded-lg border p-3">
                      <p className="text-xs font-semibold text-muted-foreground">{complaint?.reference ?? "Your complaint"}</p>
                      <p className="mt-1 text-sm font-medium">
                        {update.update_type === "under_review" ? "Under review" :
                          update.update_type === "more_information" ? "More information requested" :
                          update.update_type === "in_progress" ? "Investigation in progress" :
                          update.update_type === "resolved" ? "Resolution update" : "Company update"}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{update.message}</p>
                      <p className="mt-2 text-xs text-muted-foreground">{formatDate(update.created_at)}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
          <Panel title="What happens next" description="How your report is handled" className="customer-motion-panel">
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <Clock3 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">The quality team reviews the details you submitted.</p>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Similar reports may help the team identify a pattern. An AI match is an early signal, not proof of a defect.</p>
              </div>
              <p className="border-t pt-3 text-xs text-muted-foreground">
                Only an evidence-based investigation can confirm or rule out a product defect.
              </p>
            </div>
          </Panel>
        </div>
      </div>
      </div>
    </div>
  );
}
