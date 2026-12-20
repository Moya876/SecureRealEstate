import Link from "next/link";
import { requirePersona } from "@/lib/session";
import { listLandlordRequests, listProperties } from "@/lib/rental";
import { RequestList } from "@/components/request-list";
export default async function Page() {
  const actor = await requirePersona("landlord"); const [properties, rows] = await Promise.all([listProperties(actor), listLandlordRequests(actor)]);
  return <><div className="page-title-row"><div><p className="eyebrow">Landlord workspace</p><h1>Overview</h1></div><Link className="button primary" href={properties.length ? "/dashboard/requests/new" : "/dashboard/properties/new"}>{properties.length ? "Send tenant invite" : "Add your first property"}</Link></div><section className="metric-grid"><article><strong>{properties.length}</strong><span>Properties</span></article><article><strong>{rows.filter((r) => !["complete", "cancelled", "withdrawn"].includes(r.status)).length}</strong><span>Active requests</span></article><article><strong>{rows.filter((r) => r.status === "under_review").length}</strong><span>Under review</span></article><article><strong>{rows.filter((r) => r.status === "complete").length}</strong><span>Completed</span></article></section><section><div className="section-row"><h2>Recent requests</h2><Link href="/dashboard/requests">All requests →</Link></div><RequestList rows={rows.slice(0, 5)} /></section><p className="privacy-footnote">Tenant documents and financial details remain in the private review workspace.</p></>;
}
