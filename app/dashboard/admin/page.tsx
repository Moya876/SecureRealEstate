import { requireAdmin } from "@/lib/session";
import { reviewQueue } from "@/lib/rental";
import { RequestList } from "@/components/request-list";
import Link from "next/link";
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const rows = await reviewQueue(await requireAdmin());
  const { status } = await searchParams;
  const selected = ["under_review", "needs_information", "complete", "all"].includes(status || "") ? status! : "under_review";
  const filters = [["under_review", "Ready for review"], ["needs_information", "Awaiting tenant"], ["complete", "Completed"], ["all", "All cases"]];
  const filtered = selected === "all" ? rows : rows.filter((row) => row.status === selected);
  return <><div className="page-title-row"><div><p className="eyebrow">Reviewer workspace</p><h1>Review queue</h1><p className="page-subtitle">Open an application to inspect private evidence, request information, or publish a result.</p></div></div>
    <nav className="review-filters" aria-label="Review status">{filters.map(([value, label]) => <Link key={value} href={`/dashboard/admin?status=${value}`} aria-current={selected === value ? "page" : undefined}>{label}<span>{value === "all" ? rows.length : rows.filter((row) => row.status === value).length}</span></Link>)}</nav>
    {filtered.length ? <RequestList rows={filtered} base="/dashboard/admin" /> : <div className="empty-state"><h2>No cases in this view</h2><p>Documents appear here after the tenant saves their details, uploads all required files, and submits for review.</p></div>}
  </>;
}
