import Link from "next/link";
import { money, statusLabels, date } from "@/lib/format";
import type { publicRequest } from "@/lib/policy";
export function RequestList({ rows, base = "/dashboard/requests" }: { rows: ReturnType<typeof publicRequest>[]; base?: string }) {
  if (!rows.length) return <div className="empty-state"><h2>No requests here yet</h2><p>Your requests and their progress will appear here.</p></div>;
  return <div className="request-table"><div className="table-head"><span>Applicant</span><span>Property · rent</span><span>Status</span><span>Created</span><span /></div>{rows.map((r) => <Link className="request-row" href={`${base}/${r.id}`} key={r.id}><span><b>{r.tenantName}</b><small>{r.id.slice(0, 8).toUpperCase()}</small></span><span>{r.propertyName}<small>{money(r.monthlyRent)}</small></span><span><i className={`status ${r.status === "complete" ? "complete" : "review"}`}>{statusLabels[r.status]}</i></span><span>{date(r.createdAt)}</span><span className="row-arrow">→</span></Link>)}</div>;
}
