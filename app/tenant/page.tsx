import Link from "next/link";
import { requirePersona } from "@/lib/session";
import { listTenantRequests } from "@/lib/rental";
import { RequestList } from "@/components/request-list";
export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const actor = await requirePersona("tenant", "/tenant");
  const rows = await listTenantRequests(actor);
  const { view } = await searchParams;
  const views = [
    { value: "all", label: "All submissions", rows },
    { value: "active", label: "Active", rows: rows.filter((row) => !["complete", "cancelled", "withdrawn"].includes(row.status)) },
    { value: "complete", label: "Completed", rows: rows.filter((row) => row.status === "complete") },
    { value: "closed", label: "Closed", rows: rows.filter((row) => ["cancelled", "withdrawn"].includes(row.status)) },
  ];
  const selected = views.find((item) => item.value === view) || views[0];
  const emptyMessages: Record<string, [string, string]> = {
    all: ["No submissions yet", "Start a free verification or open the invitation your landlord emailed you."],
    active: ["No active submissions", "Applications you are preparing or that are with the review team will appear here."],
    complete: ["No completed verifications yet", "Your final results will appear here once the review team completes your verification."],
    closed: ["No closed submissions", "Withdrawn applications and cancelled requests will appear here."],
  };
  return <>
    <div className="page-title-row"><div><p className="eyebrow">Tenant workspace</p><h1>My submissions</h1><p className="page-subtitle">Start your own verification without an invitation, free during testing. If a landlord has already invited you, open their email link using the same email address.</p></div><Link className="button primary" href="/tenant/new">Start free verification</Link></div>
    <nav className="review-filters" aria-label="Submission status">{views.map((item) => <Link href={`/tenant?view=${item.value}`} key={item.value} aria-current={selected.value === item.value ? "page" : undefined}>{item.label}<span>{item.rows.length}</span></Link>)}</nav>
    {selected.rows.length ? <RequestList rows={selected.rows} base="/tenant" /> : <div className="empty-state"><h2>{emptyMessages[selected.value][0]}</h2><p>{emptyMessages[selected.value][1]}</p></div>}
  </>;
}
